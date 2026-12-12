import type { CommentThreadRecord } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getAnchorPinPoint } from "./anchor-geometry";
import {
  type CommentThreadStatus,
  getLiveCommentThreads,
  getThreadStatus,
} from "./comment-store";

// The pins the canvas draws. Resolved threads hide unless "show resolved" is
// on or the thread is open; pins on hidden layers hide with them. Imprecise
// pins share their node's corner, so they fan out in number order.

export interface CommentPin {
  number: number;
  status: CommentThreadStatus;
  thread: CommentThreadRecord;
  x: number;
  y: number;
}

const FAN_OUT_PX = 26;

export const getCommentPins = (editor: Editor): CommentPin[] => {
  const { openThreadId, showResolved } = editor.getState().comments;
  const fanIndexByNode = new Map<string, number>();
  const pins: CommentPin[] = [];

  for (const thread of getLiveCommentThreads(editor)) {
    const status = getThreadStatus(thread);
    const anchor = thread.anchor;

    if (status === "resolved" && !showResolved && thread.id !== openThreadId) {
      continue;
    }

    if (
      anchor.type === "shape" &&
      !editor.isNodeEffectivelyVisible(anchor.shapeId)
    ) {
      continue;
    }

    const point = getAnchorPinPoint(editor, anchor);

    if (!point) {
      continue;
    }

    let fanIndex = 0;

    if (anchor.type === "shape" && !anchor.isPrecise) {
      fanIndex = fanIndexByNode.get(anchor.shapeId) ?? 0;
      fanIndexByNode.set(anchor.shapeId, fanIndex + 1);
    }

    pins.push({
      number: thread.number,
      status,
      thread,
      x: point.x - (fanIndex * FAN_OUT_PX) / (editor.zoom || 1),
      y: point.y,
    });
  }

  return pins;
};
