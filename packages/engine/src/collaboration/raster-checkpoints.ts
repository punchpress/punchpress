import type {
  NodeRecord,
  PunchRecord,
  PunchStore,
} from "@punchpress/punch-schema";
import type { RecordsDiff } from "@punchpress/store";
import type { AssetManager } from "../document/assets/asset-manager";
import type { HistoryEffect } from "../history/history-manager";
import { snapshotRasterNode } from "../raster/snapshot-raster-node";
import {
  createCheckpointAsset,
  getRepointedRasterIds,
} from "./raster-checkpoint-helpers";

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

export class RasterCheckpoints {
  private readonly changed = new Map<string, number>();
  private readonly editor: CheckpointEditor;
  private enabled = false;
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
