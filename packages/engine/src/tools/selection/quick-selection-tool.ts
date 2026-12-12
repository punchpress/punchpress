import type { Editor } from "../../editor";
import { getSteppedBrushSize } from "../brush-settings";
import { StateNode } from "../state-node";
import { selectToolFromShortcut, Tool, type ToolKeyDownInfo } from "../tool";
import { MarqueeIdleState } from "./marquee-states";
import { QuickSelectionPaintingState } from "./quick-selection-painting-state";
import {
  beginSelectionGesture,
  createSelectionSession,
  getSelectionNudgeShortcuts,
  type SelectionGesture,
  type SelectionPointerDown,
} from "./selection-gesture";

class QuickSelectionRootState extends StateNode {
  static override children = () => [
    MarqueeIdleState,
    QuickSelectionPaintingState,
  ];
  static override id = "quickSelection";
  static override initial = "idle";

  gesture!: SelectionGesture;

  onPointerDown(info: SelectionPointerDown) {
    const gesture = beginSelectionGesture(this.editor, info);

    if (!gesture) {
      return;
    }

    // Without a modifier the tool's own mode applies, not the shared one.
    const modified = info.event?.shiftKey || info.event?.altKey;

    this.gesture = modified
      ? gesture
      : {
          ...gesture,
          mode: this.editor.selectionToolSettings.quickSelectionMode,
        };
    this.transition("painting", info);
  }
}

/**
 * Quick Selection (W; Shift+W switches with Magic Wand). Painting grows a
 * selection out to edges; [ and ] resize the brush.
 */
export class QuickSelectionTool extends Tool {
  readonly root: QuickSelectionRootState;

  constructor(editor: Editor) {
    super(editor);
    this.root = new QuickSelectionRootState(editor);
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
    this.editor.setActiveTool("magicWand");
    return true;
  }

  override getShortcuts() {
    const step = (direction: 1 | -1) => () => {
      const { quickSelectionSize } = this.editor.selectionToolSettings;

      this.editor.setSelectionToolSettings({
        quickSelectionSize: getSteppedBrushSize(quickSelectionSize, direction),
      });
    };

    return {
      ...getSelectionNudgeShortcuts(this.editor),
      BracketLeft: step(-1),
      BracketRight: step(1),
    };
  }

  override onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.setActiveTool("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
