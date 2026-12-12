import type { Editor } from "../editor";
import type {
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../raster/contracts";
import {
  isBrushResizeGesture,
  startBrushResizeSession,
} from "./brush-resize-session";
import { DEFAULT_BRUSH_SETTINGS } from "./brush-settings";
import { RasterStrokeRuntime } from "./raster-stroke-runtime";
import { beginQuickMaskStroke } from "./selection/quick-mask-stroke";
import {
  selectToolFromShortcut,
  Tool,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "./tool";

type BrushPointerInput = {
  event?: { altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean };
  point?: RasterPoint;
};

export class BrushTool extends Tool {
  readonly operation: RasterOperation;
  readonly runtime: RasterStrokeRuntime;

  constructor(
    editor: Editor,
    runtime: RasterStrokeRuntime,
    operation: RasterOperation = "paint"
  ) {
    super(editor);
    this.operation = operation;
    this.runtime = runtime;
  }

  get activeSession() {
    return this.runtime.activeSession;
  }

  getSettings(): RasterStrokeSettings {
    const state = this.editor.getState();

    return (
      (this.operation === "erase"
        ? state.eraserSettings
        : state.brushSettings) || DEFAULT_BRUSH_SETTINGS
    );
  }

  hasActiveSession() {
    return this.runtime.hasActiveSession();
  }

  get toolId() {
    return this.operation === "erase" ? "eraser" : "brush";
  }

  onCanvasPointerDown(input: BrushPointerInput) {
    return this.beginPointerSession(input);
  }

  onNodePointerDown(input: ToolNodePointerDownInfo) {
    return this.beginPointerSession(input);
  }

  beginPointerSession({ event, point }: BrushPointerInput) {
    if (!point) {
      return null;
    }

    if (isBrushResizeGesture(event)) {
      return startBrushResizeSession(this.editor, this.toolId, point);
    }

    return this.beginStroke({ point });
  }

  beginStroke({ point }: { point: RasterPoint }) {
    if (this.editor.pixelSelection.isQuickMask) {
      return beginQuickMaskStroke(this.editor, {
        operation: this.operation,
        point,
        settings: this.getSettings(),
      });
    }

    return this.runtime.beginStroke({
      operation: this.operation,
      point,
      settings: this.getSettings(),
    });
  }

  getShortcuts() {
    return {
      BracketLeft: () => this.editor.stepBrushSize(-1, this.toolId),
      BracketRight: () => this.editor.stepBrushSize(1, this.toolId),
    };
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.setActiveTool("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
