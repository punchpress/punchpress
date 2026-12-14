import type { Editor } from "../../editor";
import { round } from "../../math";
import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerDownInfo,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";

const getCanvasPoint = (editor: Editor, clientX: number, clientY: number) => {
  const viewer = editor.viewerRef;
  const host = editor.hostRef;

  if (!(viewer && host)) {
    return { x: 0, y: 0 };
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};

export class ShapeTool extends Tool {
  onCanvasPointerDown({ point }: ToolCanvasPointerDownInfo) {
    return this.editor.nodes.beginPlacement({
      point,
      shape: this.editor.tools.nextShapeKind,
      type: "shape",
    });
  }

  onNodePointerDown({ event, point: inputPoint }: ToolNodePointerDownInfo) {
    const point =
      event &&
      typeof event.clientX === "number" &&
      typeof event.clientY === "number"
        ? getCanvasPoint(this.editor, event.clientX, event.clientY)
        : (inputPoint ?? { x: 0, y: 0 });

    return this.editor.nodes.beginPlacement({
      point: {
        x: round(point.x, 2),
        y: round(point.y, 2),
      },
      shape: this.editor.tools.nextShapeKind,
      type: "shape",
    });
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
