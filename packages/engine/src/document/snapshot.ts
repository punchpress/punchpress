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
import type { HistoryEffect } from "../history/history-manager";
import { NodeProjection } from "./records/node-projection";
import { writeNodesToStore } from "./records/write-nodes";

// tldraw `TLEditorSnapshot.ts` (`getSnapshot` / `loadSnapshot`), document
// scope only: camera and selection are session state.
// Comments and other side lanes are not part of it; files carry them.
export const getDocumentSnapshot = (editor: Editor): PunchSnapshot => {
  if (editor.editingNodeId) {
    editor.finalizeEditing();
  }

  return editor.store.getStoreSnapshot("document", { lane: MAIN_LANE });
};

// Replaces the document without an undo step and starts a clean history.
// `lane` limits the replacement: a drawing snapshot leaves comments alone,
// while opening a file replaces every lane.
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

  editor.cancelRasterStroke();
  editor.rasterSurface?.resetSurfaces?.();
  editor.maskSurfaces.reset();
  editor.nodeTree.resetGeneratedLayerLabels();
  editor.commentAnchors.reset();
  editor.run(() => editor.store.loadStoreSnapshot(migrated, options), {
    history: "ignore",
  });
  editor.getState().loadNodes(editor.nodes);
  editor.getState().setMaskTarget(null);
  editor.getState().setMaskView(null);
  editor.resetHistory();
  editor.resetPasteSequence();
};

// The document as it will be saved: the store snapshot with `nodes` (which
// may carry raster pixels newer than their assets) written over it.
export const getSnapshotWithNodes = (
  editor: Editor,
  nodes: readonly NodeDocument[]
): PunchSnapshot => {
  const store = createPunchStore();
  store.put(Object.values(editor.store.serialize("document")));
  // The live resolver: a host URL the editor resolved for display is the
  // same pixels as the asset's durable `src`, not an edit.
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
  effects: readonly HistoryEffect[];
  records: Readonly<Record<string, PunchRecord>>;
}

export const isDocumentDirty = (editor: Editor) => {
  const records = editor.store.getRecords();
  const { effects, records: saved } = editor.savedCheckpoint;

  if (!haveSameEffects(editor.history.getAppliedEffects(), effects)) {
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

// Presence and session records change without touching the file.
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

// Assets stay in the store after their node is deleted so undo can bring the
// node back; files only carry the ones still in use.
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
