import { StateNode } from "../state-node";
import {
  type SelectionGestureOwner,
  type SelectionPointerUpdate,
  toGesturePlanePoint,
} from "./selection-gesture";

/**
 * Drags the selection outline (not pixels) from a press inside it. Shared
 * by every selection tool; the parent owns `gesture`.
 */
export class MovingSelectionState extends StateNode {
  static override id = "moving_selection";

  private offset = { x: 0, y: 0 };

  override onEnter(info: SelectionPointerUpdate) {
    this.offset = { x: 0, y: 0 };
    this.onPointerMove(info);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as SelectionGestureOwner;
    const point = toGesturePlanePoint(this.editor, gesture, info.point);

    this.offset = {
      x: Math.round(point.x - gesture.start.x),
      y: Math.round(point.y - gesture.start.y),
    };
    this.editor.pixelSelection.setPreview({
      kind: "move",
      offset: this.offset,
      planeId: gesture.plane.id,
    });
  }

  onPointerUp(info: SelectionPointerUpdate) {
    this.onPointerMove(info);
    this.editor.pixelSelection.setPreview(null);
    this.editor.pixelSelection.translate(this.offset.x, this.offset.y);
    this.parent?.transition("idle");
  }

  onCancel() {
    this.editor.pixelSelection.setPreview(null);
    this.parent?.transition("idle");
  }
}
