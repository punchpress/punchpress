import {
  getRegionAnchor,
  getShapeAnchorAt,
} from "../collaboration/comments/anchor-geometry";
import { findFrameAt } from "../collaboration/comments/comment-frames";
import type { Point } from "../nodes/primitives/geometry-types";
import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerDownInfo,
  type ToolKeyDownInfo,
} from "./tool";

// tldraw `comment-tool.tsx`: idle → pointing → dragging. A click pins a
// comment on the layer under it (Alt pins the exact spot) or on the canvas;
// a drag past the threshold marks a region, unless it ends flat or back at
// its start. The composer opens on release and the tool stays active after
// posting. Only the primary button places. A press while a thread or
// composer is open only closes it.

const DRAG_THRESHOLD_PX = 4;

export class CommentTool extends Tool {
  onCanvasPointerDown({ event, point }: ToolCanvasPointerDownInfo) {
    const editor = this.editor;

    if ((event?.button ?? 0) !== 0) {
      return null;
    }

    const { openThreadId, pending } = editor.getState().comments;

    if (openThreadId || pending) {
      editor.closeComments();
      return null;
    }

    let isDragging = false;

    return {
      cancel: () => editor.getState().setCommentUi({ regionDraft: null }),
      complete: ({
        altKey = false,
        dragDistancePx,
        point: end,
      }: {
        altKey?: boolean;
        dragDistancePx: number;
        point: Point;
      }) => {
        const region = getRegionAnchor(point, end);
        const isRegion =
          (isDragging || dragDistancePx >= DRAG_THRESHOLD_PX) &&
          region.w > 0 &&
          region.h > 0;

        editor.getState().setCommentUi({ regionDraft: null });
        editor.startComment(
          isRegion ? region : this.getClickAnchor(point, altKey)
        );
      },
      update: ({
        dragDistancePx,
        point: current,
      }: {
        dragDistancePx: number;
        point: Point;
      }) => {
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

  onKeyDown({ event, key }: ToolKeyDownInfo) {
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

  private getClickAnchor(point: Point, isPrecise: boolean) {
    const nodeId =
      this.editor.getNodeIdAtPoint(point) ??
      findFrameAt(this.editor, { ...point, h: 0, w: 0 })?.id;

    return nodeId
      ? getShapeAnchorAt(this.editor, nodeId, point, isPrecise)
      : { type: "point" as const, x: point.x, y: point.y };
  }
}
