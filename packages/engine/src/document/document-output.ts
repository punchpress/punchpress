import {
  type NodeDocument,
  type PunchRecord,
  type PunchSnapshot,
  serializePunchFile,
} from "@punchpress/punch-schema";
import { withOutputMask } from "../appearance/masks/mask-surfaces";
import type { Editor } from "../editor";
import { toSerializableDocumentNodes } from "../nodes/vector/vector-document-conversion";
import { snapshotRasterNode } from "../raster/snapshot-raster-node";
import { recordPerfSpan } from "./perf/perf-hooks";
import { PERF_SPANS } from "./perf/perf-labels";
import { getSnapshotWithNodes } from "./snapshot";

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const getOutputNodes = async (editor: Editor): Promise<NodeDocument[]> => {
  const startedAt = getNow();
  const nodes: NodeDocument[] = [];
  const committedDocumentNodes =
    editor.rasterStrokeRuntime.getCommittedDocumentNodes() as NodeDocument[];

  for (const committedNode of committedDocumentNodes) {
    const node = withOutputMask(editor, committedNode) as NodeDocument;

    if (node.type !== "image") {
      nodes.push(node);
      continue;
    }

    const snapshot = await snapshotRasterNode(editor, node);

    if (!snapshot) {
      nodes.push(node);
      continue;
    }

    nodes.push({
      ...node,
      baseHeight: snapshot.bounds.height,
      baseWidth: snapshot.bounds.width,
      baseX: snapshot.bounds.x,
      baseY: snapshot.bounds.y,
      mimeType: "image/png",
      pixelHeight: snapshot.pixelHeight,
      pixelWidth: snapshot.pixelWidth,
      src: snapshot.src,
    });
  }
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

export const getDocumentAsync = async (editor: Editor) => {
  if (editor.editingNodeId) {
    editor.finalizeEditing();
  }

  await editor.rasterCheckpoints.flush();
  const nodes = await getOutputNodes(editor);
  const snapshot = getSnapshotWithNodes(editor, nodes);

  return {
    commentRecords: getCommentRecords(snapshot),
    contents: serializePunchFile(snapshot),
    nodes,
    snapshot,
  };
};
