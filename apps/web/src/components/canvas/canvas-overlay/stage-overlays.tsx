import { PERF_COUNTERS } from "@punchpress/engine";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { CanvasPixelSelectionOverlay } from "./pixel-selection-overlay";
import { CanvasPixelSelectionTransformOverlay } from "./pixel-selection-transform-overlay";
import { CanvasQuickMaskOverlay } from "./quick-mask-overlay";
import { CanvasRasterCropOverlay } from "./raster-crop-overlay";
import { CanvasHoverPreview } from "./visuals/hover-preview";
import { CanvasSnapGuides } from "./visuals/snap-guides";

// Stage-local overlays scroll and zoom with canvas content.
export const CanvasStageOverlays = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasStageOverlay);

  return (
    <>
      <CanvasHoverPreview />
      <CanvasRasterCropOverlay />
      <CanvasSnapGuides />
      <CanvasQuickMaskOverlay />
      <CanvasPixelSelectionOverlay />
      <CanvasPixelSelectionTransformOverlay />
    </>
  );
};
