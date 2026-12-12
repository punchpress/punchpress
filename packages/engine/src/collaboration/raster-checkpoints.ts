import {
  type AssetRecord,
  AssetRecordType,
  type NodeRecord,
  type PunchRecord,
  type PunchStore,
} from "@punchpress/punch-schema";
import type { RecordsDiff } from "@punchpress/store";
import type { AssetManager } from "../document/assets/asset-manager";
import type { HistoryEffect } from "../history/history-manager";
import {
  type RasterNodeSnapshot,
  snapshotRasterNode,
} from "../raster/snapshot-raster-node";

const DEFAULT_IDLE_MS = 1500;
const MAX_RETRY_MS = 30_000;

type ImageNodeRecord = Extract<NodeRecord, { type: "image" }>;

interface CheckpointEditor {
  assets: AssetManager;
  getNode: (id: string) => any;
  rasterCropSession: unknown;
  rasterResizeOperations: Map<string, symbol>;
  rasterStrokeRuntime: {
    getActivePresentationViewport: (nodeId: string) => unknown;
    hasActiveSession: () => boolean;
  };
  rasterSurface: any;
  run: <T>(fn: () => T, options: { history: "ignore" }) => T;
  store: PunchStore;
}

// Decision 7 of the sync design: painting stays resident and local, and a
// room sees committed pixels only at an idle checkpoint. Each local pixel
// change bumps the node's revision; `idleMs` after the last change every
// changed node is encoded once, uploaded, and written as a new asset plus
// the node's `assetId`, outside undo. A node that changed again while its
// encode or upload ran keeps its newer revision and is published next time.
export class RasterCheckpoints {
  private readonly changed = new Map<string, number>();
  private readonly editor: CheckpointEditor;
  private enabled = false;
  // Consecutive passes with a failed upload; each doubles the next delay.
  private failures = 0;
  private idleMs = DEFAULT_IDLE_MS;
  private inFlight: Promise<void> | null = null;
  private nextRevision = 0;
  private readonly published = new Map<string, string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly unlisten: () => void;

  constructor(editor: CheckpointEditor) {
    this.editor = editor;
    this.unlisten = editor.store.listen(
      ({ changes }) => this.redrawRemoteRasters(changes),
      { scope: "document", source: "remote" }
    );
  }

  setEnabled(enabled: boolean, { idleMs = DEFAULT_IDLE_MS } = {}) {
    this.enabled = enabled;
    this.idleMs = idleMs;
    this.clearTimer();

    if (enabled) {
      this.schedule();
    }
  }

  markChanged(nodeId: string) {
    this.nextRevision += 1;
    this.changed.set(nodeId, this.nextRevision);
    this.schedule();
  }

  // Undo and redo of a pixel edit change resident pixels without a record
  // diff, so the effect itself reports the change.
  track(nodeId: string, effect: HistoryEffect): HistoryEffect {
    return {
      redo: () => {
        effect.redo();
        this.markChanged(nodeId);
      },
      undo: () => {
        effect.undo();
        this.markChanged(nodeId);
      },
    };
  }

  // Publishes now (save). Skipped while a raster gesture is open.
  async flush() {
    if (!this.enabled) {
      return;
    }

    this.clearTimer();
    await this.inFlight;
    await this.publish();
  }

  dispose() {
    this.enabled = false;
    this.clearTimer();
    this.unlisten();
  }

  private schedule() {
    if (!(this.enabled && this.changed.size > 0)) {
      return;
    }

    this.clearTimer();
    this.timer = setTimeout(
      () => {
        this.timer = null;
        void this.publish();
      },
      Math.min(this.idleMs * 2 ** this.failures, MAX_RETRY_MS)
    );
  }

  private clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private async publish() {
    if (this.inFlight || this.isEditingRaster()) {
      this.schedule();
      return;
    }

    this.inFlight = this.publishChanged();

    try {
      await this.inFlight;
    } finally {
      this.inFlight = null;
    }

    this.schedule();
  }

  private async publishChanged() {
    let failed = false;

    for (const [nodeId, revision] of [...this.changed]) {
      try {
        await this.publishNode(nodeId, revision);
      } catch (error) {
        failed = true;
        console.error(`Failed to checkpoint raster ${nodeId}`, error);
      }
    }

    this.failures = failed ? this.failures + 1 : 0;
  }

  private async publishNode(nodeId: string, revision: number) {
    const node = this.editor.getNode(nodeId);
    const snapshot =
      node?.type === "image"
        ? await snapshotRasterNode(this.editor, node)
        : null;

    if (!snapshot) {
      this.settle(nodeId, revision);
      return;
    }

    // Disabled (left the room) or disposed while encoding.
    if (!this.enabled || this.changed.get(nodeId) !== revision) {
      return;
    }

    const asset = await this.editor.assets.uploadPixels(
      createCheckpointAsset(node, snapshot)
    );
    const record = this.editor.store.get(nodeId) as ImageNodeRecord | undefined;

    if (
      !this.enabled ||
      this.changed.get(nodeId) !== revision ||
      this.isEditingRaster() ||
      record?.type !== "image"
    ) {
      return;
    }

    this.editor.rasterSurface?.adoptSnapshot?.(nodeId, {
      bounds: snapshot.bounds,
      src: asset.props.src,
    });
    this.editor.run(
      () => {
        this.editor.store.put([
          asset,
          {
            ...record,
            assetId: asset.id,
            baseHeight: snapshot.bounds.height,
            baseWidth: snapshot.bounds.width,
            baseX: snapshot.bounds.x,
            baseY: snapshot.bounds.y,
            pixelHeight: snapshot.pixelHeight,
            pixelWidth: snapshot.pixelWidth,
          },
        ]);
      },
      { history: "ignore" }
    );
    this.published.set(nodeId, asset.id);
    this.settle(nodeId, revision);
  }

  private settle(nodeId: string, revision: number) {
    if (this.changed.get(nodeId) === revision) {
      this.changed.delete(nodeId);
    }
  }

  private isEditingRaster() {
    return Boolean(
      this.editor.rasterStrokeRuntime.hasActiveSession() ||
      this.editor.rasterCropSession ||
      this.editor.rasterResizeOperations.size > 0
    );
  }

  // A peer's checkpoint (or crop) points a node at new pixels: drop the
  // resident surface so it decodes them, unless this editor holds pixels
  // the room has not seen yet. Those win at its own next checkpoint. A
  // removed node's surface goes too, so a peer re-adding the node (undo of
  // a delete) decodes the pixels it points at.
  private redrawRemoteRasters(changes: RecordsDiff<PunchRecord>) {
    const surface = this.editor.rasterSurface;

    if (!surface?.releaseSurface) {
      return;
    }

    for (const record of Object.values(changes.removed)) {
      if (record.typeName === "node" && record.type === "image") {
        this.changed.delete(record.id);
        surface.releaseSurface(record.id);
      }
    }

    for (const nodeId of getRepointedRasterIds(
      this.editor.store,
      changes.updated
    )) {
      const record = this.editor.store.get(nodeId) as ImageNodeRecord;

      if (
        this.changed.has(nodeId) ||
        this.editor.rasterStrokeRuntime.getActivePresentationViewport(nodeId) ||
        this.published.get(nodeId) === record.assetId
      ) {
        continue;
      }

      surface.releaseSurface(nodeId);
    }
  }
}

const getRepointedRasterIds = (
  store: PunchStore,
  updated: Record<string, [PunchRecord, PunchRecord]>
) => {
  const nodeIds = new Set<string>();
  const assetIds = new Set<string>();

  for (const [from, to] of Object.values(updated)) {
    if (
      to.typeName === "node" &&
      to.type === "image" &&
      from.typeName === "node" &&
      from.type === "image" &&
      from.assetId !== to.assetId
    ) {
      nodeIds.add(to.id);
    }

    if (
      to.typeName === "asset" &&
      from.typeName === "asset" &&
      from.props.src !== to.props.src
    ) {
      assetIds.add(to.id);
    }
  }

  if (assetIds.size > 0) {
    for (const record of Object.values(store.getRecords())) {
      if (
        record.typeName === "node" &&
        record.type === "image" &&
        assetIds.has(record.assetId)
      ) {
        nodeIds.add(record.id);
      }
    }
  }

  return nodeIds;
};

const createCheckpointAsset = (
  node: { name?: string },
  snapshot: RasterNodeSnapshot
): AssetRecord => ({
  id: AssetRecordType.createId(),
  meta: {},
  props: {
    h: snapshot.pixelHeight,
    mimeType: "image/png",
    name: node.name || "Image",
    src: snapshot.src,
    w: snapshot.pixelWidth,
  },
  type: "image",
  typeName: "asset",
});
