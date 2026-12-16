import {
  type AssetRecord,
  createPunchStore,
  findRecordIssues,
  getNodeAssetIds,
  type NodeDocument,
  normalizeNodesForSchema,
  type PunchRecord,
  type PunchSnapshot,
  punchSchema,
} from "@punchpress/punch-schema";
import {
  areRecordsEqual,
  type LaneOptions,
  MAIN_LANE,
} from "@punchpress/store";
import type { Editor } from "../editor";
import type { HistoryEffect } from "../history";
import { NodeProjection } from "./records/node-projection";
import { writeNodesToStore } from "./records/write-nodes";

export const getDocumentSnapshot = (editor: Editor): PunchSnapshot => {
  if (editor.tools.textEditing.nodeId) {
    editor.tools.textEditing.finalize();
  }

  return editor.store.getStoreSnapshot("document", { lane: MAIN_LANE });
};

export const loadDocumentSnapshot = (
  editor: Editor,
  snapshot: PunchSnapshot,
  options: LaneOptions = {}
) => {
  const migrated = editor.store.migrateSnapshot(snapshot);
  const issues = findRecordIssues(migrated.store);

  if (issues.length > 0) {
    throw new Error(`Invalid document: ${issues.join("; ")}`);
  }

  editor.document.design.reset();
  editor.raster.cancelStroke();
  editor.rasterSurface?.resetSurfaces?.();
  editor.maskSurfaces.reset();
  editor.nodeTree.resetGeneratedLayerLabels();
  editor.commentAnchors.reset();
  editor.run(() => editor.store.loadStoreSnapshot(migrated, options), {
    history: "ignore",
  });
  editor.getState().loadNodes(editor.nodes.all);
  editor.getState().setMaskTarget(null);
  editor.getState().setMaskView(null);
  editor.history.reset();
  editor.document.clipboard.resetPasteSequence();
};

export const getSnapshotWithNodes = (
  editor: Editor,
  nodes: readonly NodeDocument[],
  records = editor.store.serialize("document")
): PunchSnapshot => {
  const store = createPunchStore();
  store.put(Object.values(records));
  const resolveSrc = (asset: AssetRecord) => editor.assets.getSrc(asset);
  const projection = new NodeProjection(resolveSrc);
  projection.project(store.getRecords());
  writeNodesToStore(normalizeNodesForSchema([...nodes]), {
    onAssetWritten: () => undefined,
    projection,
    resolveSrc,
    store,
  });

  return {
    schema: punchSchema.serialize(),
    store: withoutUnusedAssets(store.serialize("document")),
  };
};

export interface DocumentSaveCheckpoint {
  coverFrameId?: string;
  effects: readonly HistoryEffect[];
  records: Readonly<Record<string, PunchRecord>>;
}

export const isDocumentDirty = (editor: Editor) => {
  const records = editor.store.getRecords();
  if (
    editor.savedCheckpoint.coverFrameId !== editor.document.design.coverFrameId
  )
    return true;
  const { effects, records: saved } = editor.savedCheckpoint;

  if (!haveSameEffects(editor.historyManager.getAppliedEffects(), effects)) {
    return true;
  }

  if (records === saved) {
    return false;
  }

  if (
    editor.dirtyCache?.records === records &&
    editor.dirtyCache.saved === saved
  ) {
    return editor.dirtyCache.isDirty;
  }

  const isSaved = (record: PunchRecord) =>
    editor.store.schema.getType(record.typeName)?.scope === "document";
  const isDirty = !areRecordMapsEqual(records, saved, isSaved);
  editor.dirtyCache = { isDirty, records, saved };
  return isDirty;
};

const haveSameEffects = (
  a: readonly HistoryEffect[],
  b: readonly HistoryEffect[]
) => {
  return (
    a.length === b.length && a.every((effect, index) => effect === b[index])
  );
};

const areRecordMapsEqual = (
  a: Readonly<Record<string, PunchRecord>>,
  b: Readonly<Record<string, PunchRecord>>,
  isSaved: (record: PunchRecord) => boolean
) => {
  const aKeys = Object.keys(a).filter((id) => isSaved(a[id]));

  if (aKeys.length !== Object.keys(b).filter((id) => isSaved(b[id])).length) {
    return false;
  }

  return aKeys.every((id) => a[id] === b[id] || areRecordsEqual(a[id], b[id]));
};

const withoutUnusedAssets = (store: Record<string, PunchRecord>) => {
  const used = new Set<string>();

  for (const record of Object.values(store)) {
    if (record.typeName === "node") {
      for (const assetId of getNodeAssetIds(record)) {
        used.add(assetId);
      }
    }
  }

  return Object.fromEntries(
    Object.entries(store).filter(
      ([id, record]) => record.typeName !== "asset" || used.has(id)
    )
  );
};
