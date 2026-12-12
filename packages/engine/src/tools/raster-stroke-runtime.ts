import { MaskStrokeSession } from "../appearance/masks/mask-stroke-session";
import { measurePerf } from "../document/perf/perf-hooks";
import type { Editor } from "../editor";
import type {
  RasterOperation,
  RasterPoint,
  RasterStrokeSettings,
} from "../raster/contracts";
import { getRasterTargetState } from "./brush-target";
import { DeferredRasterStrokeSession } from "./deferred-raster-stroke-session";
import {
  type ManagedRasterStrokeSession,
  makeRasterSessionIdempotent,
  recordRasterDebugEvent,
} from "./raster-stroke-helpers";

export { expandFrameRasterToBounds } from "./raster-stroke-expansion";
export {
  ensureResidentRasterSurface,
  type RasterStrokeRuntimeSession,
} from "./raster-stroke-helpers";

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
      this.activeSession?.getCommittedDocumentNodes?.() ?? this.editor.nodes
    );
  }

  beginStroke({ operation, point, settings }: BeginRasterStrokeInput) {
    return measurePerf("brush.stroke.begin", () => {
      const targetState = getRasterTargetState(this.editor, {
        tool: operation === "erase" ? "eraser" : "brush",
      });

      if (!targetState.enabled) {
        recordRasterDebugEvent("target.missing", {
          activeLayerId: this.editor.activeLayerId,
          activeTool: this.editor.activeTool,
        });
        return null;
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
      this.editor.notifyInteractionPreviewChanged();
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
      this.editor.notifyInteractionPreviewChanged();
    }
  }

  cancelActiveStroke() {
    this.activeSession?.cancel();
  }
}
