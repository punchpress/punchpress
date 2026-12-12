import type {
  CommentAnchor,
  CommentThreadRecord,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getAnchorPinPoint } from "./anchor-geometry";
import { getCommentPins } from "./comment-pins";
import { getCommentThread, getCommentThreads } from "./comment-store";

// tldraw `commenting/src/canvas/anchor-lifecycle.ts`, single page:
// - A node is deleted: its threads become `point` anchors where the pin last
//   drew, so the conversation outlives the node. Deleting an artboard or group
//   removes each descendant record, so their threads convert too.
// - The node comes back (undo): threads re-attach, unless the pin was moved
//   in the meantime.
// `beforeDelete` snapshots pins while the node still has geometry; the
// operation-complete pass settles once the store has. Remote changes are the
// sender's to maintain.

type ShapeAnchor = Extract<CommentAnchor, { type: "shape" }>;
type Point = { x: number; y: number };

interface ConvertedThread {
  anchor: ShapeAnchor;
  point: Point;
  threadId: string;
}

export const registerCommentAnchorLifecycle = (editor: Editor) => {
  const pendingByNode = new Map<string, Map<string, Point | null>>();
  const convertedByNode = new Map<string, ConvertedThread[]>();
  const returnedNodeIds = new Set<string>();
  const sideEffects = editor.store.sideEffects;

  sideEffects.registerBeforeDeleteHandler("node", (node, source) => {
    if (source === "remote") {
      return undefined;
    }

    const threads = getCommentThreads(editor).filter((thread) =>
      isAnchoredTo(thread.anchor, node.id)
    );

    if (threads.length === 0) {
      return undefined;
    }

    // Where each pin draws, fan-out included, so imprecise pins that shared
    // the node's corner stay apart.
    const drawn = new Map(
      getCommentPins(editor).map((pin) => [pin.thread.id, pin])
    );
    const pins = pendingByNode.get(node.id) ?? new Map();

    for (const thread of threads) {
      const pin = drawn.get(thread.id);
      pins.set(
        thread.id,
        pin ? { x: pin.x, y: pin.y } : getAnchorPinPoint(editor, thread.anchor)
      );
    }

    pendingByNode.set(node.id, pins);
    return undefined;
  });

  sideEffects.registerAfterCreateHandler("node", (node, source) => {
    if (source !== "remote" && convertedByNode.has(node.id)) {
      returnedNodeIds.add(node.id);
    }
  });

  sideEffects.registerOperationCompleteHandler((source) => {
    if (
      source === "remote" ||
      (pendingByNode.size === 0 && returnedNodeIds.size === 0)
    ) {
      return;
    }

    const settled = [...pendingByNode];
    const returned = [...returnedNodeIds];
    pendingByNode.clear();
    returnedNodeIds.clear();
    const updates = [
      ...convertDeleted(editor, settled, convertedByNode),
      ...reattachReturned(editor, returned, convertedByNode),
    ];

    if (updates.length > 0) {
      editor.store.put(updates);
    }
  });

  return {
    // A new or opened document starts with nothing to re-attach.
    reset: () => {
      pendingByNode.clear();
      convertedByNode.clear();
      returnedNodeIds.clear();
    },
  };
};

const convertDeleted = (
  editor: Editor,
  settled: [string, Map<string, Point | null>][],
  convertedByNode: Map<string, ConvertedThread[]>
): CommentThreadRecord[] => {
  const updates: CommentThreadRecord[] = [];

  for (const [nodeId, pins] of settled) {
    if (editor.store.has(nodeId)) {
      continue;
    }

    for (const [threadId, point] of pins) {
      const thread = getCommentThread(editor, threadId);

      if (!(point && thread && isAnchoredTo(thread.anchor, nodeId))) {
        continue;
      }

      const converted = convertedByNode.get(nodeId) ?? [];
      converted.push({ anchor: thread.anchor, point, threadId });
      convertedByNode.set(nodeId, converted);
      updates.push({ ...thread, anchor: { type: "point", ...point } });
    }
  }

  return updates;
};

const reattachReturned = (
  editor: Editor,
  returned: string[],
  convertedByNode: Map<string, ConvertedThread[]>
): CommentThreadRecord[] => {
  const updates: CommentThreadRecord[] = [];

  for (const nodeId of returned) {
    const converted = convertedByNode.get(nodeId);

    if (!(converted && editor.store.has(nodeId))) {
      continue;
    }

    convertedByNode.delete(nodeId);

    for (const { anchor, point, threadId } of converted) {
      const thread = getCommentThread(editor, threadId);
      const current = thread?.anchor;

      // A pin moved since the conversion was placed on purpose; it stays.
      if (
        thread &&
        current?.type === "point" &&
        current.x === point.x &&
        current.y === point.y
      ) {
        updates.push({ ...thread, anchor });
      }
    }
  }

  return updates;
};

const isAnchoredTo = (
  anchor: CommentAnchor,
  nodeId: string
): anchor is ShapeAnchor => {
  return anchor.type === "shape" && anchor.shapeId === nodeId;
};
