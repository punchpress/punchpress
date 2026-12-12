import type { Editor } from "../../editor";
import { StateNode } from "../state-node";
import { selectToolFromShortcut, Tool, type ToolKeyDownInfo } from "../tool";
import { MarqueeIdleState } from "./marquee-states";
import { MovingSelectionState } from "./moving-selection-state";
import {
  beginSelectionGesture,
  createSelectionSession,
  getSelectionNudgeShortcuts,
  isSelectionDrag,
  type SelectionGesture,
  type SelectionGestureOwner,
  type SelectionPointerDown,
  type SelectionPointerUpdate,
} from "./selection-gesture";

class WandPointingState extends StateNode {
  static override id = "pointing";

  override onEnter() {
    this.editor.getState().setPixelSelectionGestureActive(true);
  }

  onPointerMove(info: SelectionPointerUpdate) {
    const { gesture } = this.parent as SelectionGestureOwner;

    if (isSelectionDrag(info) && gesture.startsInsideSelection) {
      this.parent?.transition("moving_selection", info);
    }
  }

  onPointerUp() {
    const { gesture } = this.parent as SelectionGestureOwner;

    this.parent?.transition("idle");
    void this.editor.pixelSelection.magicWand(gesture.start, {
      mode: gesture.mode,
      planeId: gesture.plane.id,
    });
  }

  onCancel() {
    this.parent?.transition("idle");
  }
}

class MagicWandRootState extends StateNode {
  static override children = () => [
    MarqueeIdleState,
    WandPointingState,
    MovingSelectionState,
  ];
  static override id = "magicWand";
  static override initial = "idle";

  gesture!: SelectionGesture;

  onPointerDown(info: SelectionPointerDown) {
    const gesture = beginSelectionGesture(this.editor, info);

    if (gesture) {
      this.gesture = gesture;
      this.transition("pointing", info);
    }
  }
}

/**
 * Magic Wand (W; Shift+W switches with Quick Selection). A click selects
 * pixels similar to the clicked one; dragging from inside the selection in
 * replace mode moves its outline.
 */
export class MagicWandTool extends Tool {
  readonly root: MagicWandRootState;

  constructor(editor: Editor) {
    super(editor);
    this.root = new MagicWandRootState(editor);
  }

  override hasActiveSession() {
    return this.root.current?.id !== "idle";
  }

  override onCanvasPointerDown(info: SelectionPointerDown) {
    if (this.hasActiveSession()) {
      this.root.handleEvent("onCancel");
    }

    this.root.handleEvent("onPointerDown", info);
    return this.hasActiveSession() ? createSelectionSession(this.root) : null;
  }

  override onDeactivate() {
    if (this.hasActiveSession()) {
      this.root.handleEvent("onCancel");
    }

    return false;
  }

  override cycleVariant() {
    this.editor.setActiveTool("quickSelection");
    return true;
  }

  override getShortcuts() {
    return getSelectionNudgeShortcuts(this.editor);
  }

  override onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.setActiveTool("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
