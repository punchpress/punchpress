import { getRegionAnchor, getShapeAnchorAt } from "../comments/anchor-geometry";
import { findFrameAt } from "../comments/comment-frames";
import { selectToolFromShortcut, Tool } from "./tool";

// tldraw `comment-tool.tsx`: idle → pointing → dragging. A click pins a
// comment on the layer under it (Alt pins the exact spot) or on the canvas;
// a drag past the threshold marks a region. The composer opens on release
// and the tool stays active after posting. A press while a thread or
// composer is open only closes it.

const DRAG_THRESHOLD_PX = 4;

export class CommentTool extends Tool {
  onCanvasPointerDown({ point }) {
    const editor = this.editor;
    const { openThreadId, pending } = editor.getState().comments;

    if (openThreadId || pending) {
      editor.closeComments();
      return null;
    }

    let isDragging = false;

    return {
      cancel: () => editor.getState().setCommentUi({ regionDraft: null }),
      complete: ({ altKey, dragDistancePx, point: end }) => {
        editor.getState().setCommentUi({ regionDraft: null });
        editor.startComment(
          isDragging || dragDistancePx >= DRAG_THRESHOLD_PX
            ? getRegionAnchor(point, end)
            : this.getClickAnchor(point, altKey)
        );
      },
      update: ({ dragDistancePx, point: current }) => {
        isDragging = isDragging || dragDistancePx >= DRAG_THRESHOLD_PX;

        if (isDragging) {
          const { pinX, pinY, type, ...regionDraft } = getRegionAnchor(
            point,
            current
          );
          editor.getState().setCommentUi({ regionDraft });
        }
      },
    };
  }

  onKeyDown({ event, key }) {
    if (key === "escape") {
      const { openThreadId, pending } = this.editor.getState().comments;

      if (openThreadId || pending) {
        this.editor.closeComments();
      } else {
        this.editor.setActiveTool("pointer");
      }

      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }

  onDeactivate() {
    this.editor.getState().setCommentUi({ pending: null, regionDraft: null });
    return false;
  }

  private getClickAnchor(point, isPrecise: boolean) {
    const nodeId =
      this.editor.getBoundsNodeIdAtPoint(point) ??
      findFrameAt(this.editor, { ...point, h: 0, w: 0 })?.id;

    return nodeId
      ? getShapeAnchorAt(this.editor, nodeId, point, isPrecise)
      : { type: "point" as const, x: point.x, y: point.y };
  }
}
