import type { Editor } from "../../editor";
import { StateNode } from "../state-node";
import { selectToolFromShortcut, Tool, type ToolKeyDownInfo } from "../tool";
import {
  MarqueeDraggingState,
  MarqueeIdleState,
  MarqueePointingState,
} from "./marquee-states";
import { MovingSelectionState } from "./moving-selection-state";
import {
  beginSelectionGesture,
  createSelectionSession,
  getSelectionNudgeShortcuts,
  type SelectionGesture,
  type SelectionPointerDown,
} from "./selection-gesture";

class MarqueeRootState extends StateNode {
  static override children = () => [
    MarqueeIdleState,
    MarqueePointingState,
    MarqueeDraggingState,
    MovingSelectionState,
  ];
  static override id = "marquee";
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

/** Rectangular and Elliptical Marquee (M; Shift+M switches shape). */
export class MarqueeTool extends Tool {
  readonly root: MarqueeRootState;

  constructor(editor: Editor) {
    super(editor);
    this.root = new MarqueeRootState(editor);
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
    const { marqueeShape } = this.editor.selectionToolSettings;

    this.editor.setSelectionToolSettings({
      marqueeShape: marqueeShape === "rect" ? "ellipse" : "rect",
    });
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
