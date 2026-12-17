import type { Editor } from "../../editor";
import {
  DEFAULT_BRUSH_SETTINGS,
  makeRasterSessionIdempotent,
  type ManagedRasterStrokeSession,
  type RasterOperation,
  type RasterPoint,
  type RasterStrokeSettings,
} from "../../raster";
import { beginQuickMaskStroke } from "../selection/quick-mask-stroke";
import {
  selectToolFromShortcut,
  Tool,
  type ToolKeyDownInfo,
  type ToolNodePointerDownInfo,
} from "../tool";
import {
  isBrushResizeGesture,
  startBrushResizeSession,
} from "./brush-resize-session";
import { RasterStrokeRuntime } from "./raster-stroke-runtime";

type BrushPointerInput = {
  event?: {
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
  };
  point?: RasterPoint;
};

export class BrushTool extends Tool {
  private preview: ManagedRasterStrokeSession | null = null;
  private last: {
    id: string | null;
    point: RasterPoint;
    target: string;
  } | null = null;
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
    return this.preview ?? this.runtime.activeSession;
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
    return Boolean(this.activeSession);
  }

  onDeactivate() {
    if (!this.activeSession) return false;
    this.activeSession.cancel();
    return true;
  }

  onHistoryChanged() {
    if (this.editor.tools.active === this.toolId) return false;
    this.editor.tools.setActive(this.toolId);
    return true;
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
      return this.trackPreview(
        startBrushResizeSession(this.editor, this.toolId, point)
      );
    }

    const { paint } = this.editor.pixelSelection;
    if (event?.altKey || paint.sampling) {
      if (!event?.altKey) paint.setSampling(false);
      void paint.click(point, true);
      return null;
    }
    const id = this.editor.nodes.activeLayerId;
    const target = this.editor.pixelSelection.isQuickMask
      ? "quick"
      : (this.editor.appearance.masks.getTarget()?.part ?? "content");
    const start =
      event?.shiftKey &&
      this.last &&
      this.last.id === id &&
      this.last.target === target
        ? this.last.point
        : point;
    const session = this.beginStroke({ point: start });
    if (!session) return null;
    if (start !== point) session.update({ point });
    const complete = session.complete.bind(session);
    session.complete = (input: { point: RasterPoint }) => {
      if (session === this.activeSession) {
        this.last = {
          point: input.point,
          id: this.editor.nodes.activeLayerId,
          target,
        };
      }
      return complete(input);
    };
    return session;
  }

  beginStroke({ point }: { point: RasterPoint }) {
    if (this.editor.pixelSelection.isQuickMask) {
      const preview = beginQuickMaskStroke(this.editor, {
        operation: this.operation,
        point,
        settings: this.getSettings(),
      });
      return preview && this.trackPreview(preview);
    }

    return this.runtime.beginStroke({
      operation: this.operation,
      point,
      settings: this.getSettings(),
    });
  }

  private trackPreview<T extends ManagedRasterStrokeSession>(session: T) {
    this.preview = makeRasterSessionIdempotent(session, () => {
      if (this.preview === session) this.preview = null;
    });
    return session;
  }

  getShortcuts() {
    return {
      BracketLeft: () => this.editor.tools.stepBrushSize(-1, this.toolId),
      BracketRight: () => this.editor.tools.stepBrushSize(1, this.toolId),
    };
  }

  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
