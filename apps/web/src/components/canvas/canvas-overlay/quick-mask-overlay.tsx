import { useRef } from "react";
import { useEditorPreviewValue } from "../../../editor-react/use-editor-preview-value";
import { useQuickMaskCanvas } from "./use-quick-mask-canvas";

// Quick Mask: a plane-sized canvas of the unselected area, tinted by CSS
// tokens and placed on the plane with its plane-to-world matrix.
export const CanvasQuickMaskOverlay = () => {
  const view = useEditorPreviewValue((editor) =>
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
      aria-hidden="true"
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
