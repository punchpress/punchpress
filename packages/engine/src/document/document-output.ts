import {
  getSnapshotNodes,
  type NodeDocument,
  type PunchRecord,
  type PunchSnapshot,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { withOutputMask } from "../appearance";
import type { Editor } from "../editor";
import { toSerializableDocumentNodes } from "../nodes";
import { recordPerfSpan } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";
import { snapshotRasterNode } from "../raster";
import { getSnapshotWithNodes } from "./snapshot";

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

export interface GetOutputNodesOptions {
  skipHiddenAssets?: boolean;
}

const getHiddenNodeIds = (nodes: readonly NodeDocument[]) => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const hidden = new Map<string, boolean>();

  const isHidden = (nodeId: string): boolean => {
    const cached = hidden.get(nodeId);
    if (cached !== undefined) {
      return cached;
    }

    const node = byId.get(nodeId);
    if (!node) {
      return false;
    }

    const result =
      node.visible === false ||
      (node.parentId !== undefined && isHidden(node.parentId));
    hidden.set(nodeId, result);
    return result;
  };

  for (const node of nodes) {
    isHidden(node.id);
  }

  return hidden;
};

export const getOutputNodes = async (
  editor: Editor,
  ids?: ReadonlySet<string>,
  options: GetOutputNodesOptions = {}
): Promise<NodeDocument[]> => {
  const startedAt = getNow();
  const committedDocumentNodes =
    editor.rasterStrokeRuntime.getCommittedDocumentNodes() as NodeDocument[];
  const selectedNodes = ids
    ? committedDocumentNodes.filter((node) => ids.has(node.id))
    : committedDocumentNodes;
  const hiddenById = options.skipHiddenAssets
    ? getHiddenNodeIds(selectedNodes)
    : null;

  const nodes = await Promise.all(
    selectedNodes.map(async (committedNode) => {
      if (hiddenById?.get(committedNode.id)) {
        return committedNode;
      }

      const node = withOutputMask(editor, committedNode) as NodeDocument;

      if (node.type !== "image") {
        return node;
      }

      if (
        node.src?.startsWith("data:") &&
        editor.rasterSurface?.hasOriginalPixels?.(node.id, node.src)
      )
        return node;
      const snapshot = await snapshotRasterNode(editor, node, "document");

      if (!snapshot) {
        return node;
      }

      return {
        ...node,
        baseHeight: snapshot.bounds.height,
        baseWidth: snapshot.bounds.width,
        baseX: snapshot.bounds.x,
        baseY: snapshot.bounds.y,
        mimeType: "image/png" as const,
        pixelHeight: snapshot.pixelHeight,
        pixelWidth: snapshot.pixelWidth,
        src: snapshot.src,
      };
    })
  );
  const endedAt = getNow();

  recordPerfSpan({
    depth: 0,
    durationMs: endedAt - startedAt,
    endMs: endedAt,
    label: PERF_SPANS.rasterDocumentSnapshot,
    startMs: startedAt,
  });

  return toSerializableDocumentNodes(nodes);
};

const getCommentRecords = (snapshot: PunchSnapshot): PunchRecord[] => {
  return Object.values(snapshot.store).filter(
    (record): record is PunchRecord =>
      Boolean(record) &&
      typeof record === "object" &&
      "typeName" in record &&
      (record.typeName === "comment-thread" || record.typeName === "comment")
  );
};

export const getExportDocumentAsync = async (editor: Editor) => {
  if (editor.tools.textEditing.nodeId) {
    editor.tools.textEditing.finalize();
  }

  const records = editor.store.serialize("document");
  const [nodes] = await Promise.all([
    getOutputNodes(editor),
    editor.rasterCheckpoints.flush(),
  ]);
  const snapshot = getSnapshotWithNodes(editor, nodes, records);

  return {
    commentRecords: getCommentRecords(snapshot),
    contents: "",
    nodes: getSnapshotNodes(snapshot),
    snapshot,
  };
};

export const getDocumentAsync = async (editor: Editor) => {
  const doc = await getExportDocumentAsync(editor);

  return {
    ...doc,
    contents: serializePunchFile(doc.snapshot),
  };
};
