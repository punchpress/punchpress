import { useRef } from "react";
import { useEditorSurfaceValue } from "../../../editor-react/use-editor-surface-value";
import { useQuickMaskCanvas } from "./use-quick-mask-canvas";

export const CanvasQuickMaskOverlay = () => {
  const view = useEditorSurfaceValue((editor) =>
    editor.pixelSelection.quickMask.getOverlay()
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useQuickMaskCanvas(canvasRef, view);

  if (!view) {
    return null;
  }

  const m = view.planeToWorld;

  return (
    <canvas
      className="canvas-quick-mask z-30"
      data-testid="quick-mask-overlay"
      ref={canvasRef}
      style={{
        height: view.height,
        transform: `matrix(${m.a}, ${m.b}, ${m.c}, ${m.d}, ${m.e}, ${m.f})`,
        width: view.width,
      }}
    />
  );
};
