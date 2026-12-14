import type { Editor } from "../../editor";
import { LASSO_KINDS, type LassoKind } from "../../raster";
import { StateNode } from "../state-node";
import {
  selectToolFromShortcut,
  Tool,
  type ToolCanvasPointerMoveInfo,
  type ToolKeyDownInfo,
} from "../tool";
import { LASSO_PATH_KEYS, LassoPathState } from "./lasso-path-state";
import {
  LassoFreehandState,
  LassoIdleState,
  LassoPointingState,
} from "./lasso-states";
import { MovingSelectionState } from "./moving-selection-state";
import {
  beginSelectionGesture,
  createSelectionSession,
  getSelectionNudgeShortcuts,
  type SelectionGesture,
  type SelectionPointerDown,
} from "./selection-gesture";

class LassoRootState extends StateNode {
  static override children = () => [
    LassoIdleState,
    LassoPointingState,
    LassoFreehandState,
    LassoPathState,
    MovingSelectionState,
  ];
  static override id = "lasso";
  static override initial = "idle";

  gesture!: SelectionGesture;
  kind: LassoKind = "freehand";

  onPointerDown(info: SelectionPointerDown) {
    if (this.current?.id === "path") {
      return;
    }

    const gesture = beginSelectionGesture(this.editor, info);

    if (!gesture) {
      return;
    }

    this.gesture = gesture;
    this.kind = this.editor.tools.selectionToolSettings.lassoKind;

    if (this.kind === "freehand" || gesture.startsInsideSelection) {
      this.transition("pointing", info);
    } else {
      this.transition("path", { press: info.point });
    }
  }
}

export class LassoTool extends Tool {
  readonly root: LassoRootState;

  constructor(editor: Editor) {
    super(editor);
    this.root = new LassoRootState(editor);
  }

  override hasActiveSession() {
    return this.root.current?.id !== "idle";
  }

  override onCanvasPointerDown(info: SelectionPointerDown) {
    if (this.hasActiveSession() && !this.hasOpenPath()) {
      this.root.handleEvent("onCancel");
    }

    this.root.handleEvent("onPointerDown", info);
    return this.hasActiveSession() ? createSelectionSession(this.root) : null;
  }

  override onCanvasPointerMove({ event, point }: ToolCanvasPointerMoveInfo) {
    if (!this.hasOpenPath()) {
      return false;
    }

    this.root.handleEvent("onPointerMove", {
      altKey: event?.altKey,
      point,
      preserveAspectRatio: event?.shiftKey,
    });
    return true;
  }

  override onDeactivate() {
    if (this.hasActiveSession()) {
      this.root.handleEvent("onCancel");
    }

    return false;
  }

  override cycleVariant() {
    const { lassoKind } = this.editor.tools.selectionToolSettings;
    const next = LASSO_KINDS.indexOf(lassoKind) + 1;

    this.onDeactivate();
    this.editor.tools.setSelectionToolSettings({
      lassoKind: LASSO_KINDS[next % LASSO_KINDS.length],
    });
    return true;
  }

  override getShortcuts() {
    if (!this.hasOpenPath()) {
      return getSelectionNudgeShortcuts(this.editor);
    }

    return Object.fromEntries(
      Object.keys(LASSO_PATH_KEYS).map((code) => [
        code,
        () => this.root.handleEvent("onKeyDown", { code }),
      ])
    );
  }

  override onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }

  private hasOpenPath() {
    return this.root.current?.id === "path";
  }
}
