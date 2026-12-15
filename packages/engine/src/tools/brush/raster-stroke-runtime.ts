import type { Editor } from "../../editor";
import { measurePerf } from "../../perf-hooks";
import {
  getRasterTargetState,
  makeRasterSessionIdempotent,
  type ManagedRasterStrokeSession,
  MaskStrokeSession,
  type RasterOperation,
  type RasterPoint,
  type RasterStrokeSettings,
  recordRasterDebugEvent,
} from "../../raster";
import { DeferredRasterStrokeSession } from "./deferred-raster-stroke-session";

export { expandFrameRasterToBounds } from "../../raster";
export {
  ensureResidentRasterSurface,
  type RasterStrokeRuntimeSession,
} from "../../raster";

type BeginRasterStrokeInput = {
  operation: RasterOperation;
  point: RasterPoint;
  settings: RasterStrokeSettings;
};

export class RasterStrokeRuntime {
  readonly editor: Editor;
  activeSession: ManagedRasterStrokeSession | null = null;

  constructor(editor: Editor) {
    this.editor = editor;
  }

  hasActiveSession() {
    return Boolean(this.activeSession);
  }

  getActivePresentationViewport(nodeId: string) {
    const viewport = this.activeSession?.getPresentationViewport?.();

    return viewport?.targetId === nodeId ? viewport : null;
  }

  getCommittedDocumentNodes() {
    return (
      this.activeSession?.getCommittedDocumentNodes?.() ?? this.editor.nodes.all
    );
  }

  beginStroke({ operation, point, settings }: BeginRasterStrokeInput) {
    return measurePerf("brush.stroke.begin", () => {
      const targetState = getRasterTargetState(this.editor, {
        tool: operation === "erase" ? "eraser" : "brush",
      });

      if (!targetState.enabled) {
        recordRasterDebugEvent("target.missing", {
          activeLayerId: this.editor.nodes.activeLayerId,
          activeTool: this.editor.tools.active,
        });
        return null;
      }

      if (operation === "erase" && targetState.kind === "existing") {
        const image = this.editor.nodes.get(targetState.nodeId);
        if (image?.type === "image" && image.alphaLocked) return null;
      }
      const strokeSession =
        targetState.kind === "mask"
          ? MaskStrokeSession.begin({
              editor: this.editor,
              nodeId: targetState.nodeId,
              onEnd: (ended) => this.clearActiveSession(ended),
              operation,
              point,
              settings,
            })
          : new DeferredRasterStrokeSession({
              operation,
              point,
              settings,
              targetState,
              tool: this,
            });

      if (!strokeSession) {
        return null;
      }

      const session = makeRasterSessionIdempotent(strokeSession);
      this.activeSession = session;
      this.editor.selection.preview.notifyInteractionChanged();
      return session;
    });
  }

  clearActiveSession(session: ManagedRasterStrokeSession) {
    if (
      this.activeSession === session ||
      (this.activeSession as DeferredRasterStrokeSession | null)?.delegate ===
        session
    ) {
      this.activeSession = null;
      this.editor.selection.preview.notifyInteractionChanged();
    }
  }

  cancelActiveStroke() {
    this.activeSession?.cancel();
  }
}
