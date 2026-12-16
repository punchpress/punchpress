import { PERF_COUNTERS } from "@/performance/telemetry";
import { usePerformanceRenderCounter } from "../../../performance/use-performance-render-counter";
import { FreeTransform } from "./free-transform";
import { CanvasPixelSelectionOverlay } from "./pixel-selection-overlay";
import { CanvasPixelSelectionTransformOverlay } from "./pixel-selection-transform-overlay";
import { CanvasQuickMaskOverlay } from "./quick-mask-overlay";
import { CanvasRasterCropOverlay } from "./raster-crop-overlay";
import { CanvasHoverPreview } from "./visuals/hover-preview";
import { CanvasSnapGuides } from "./visuals/snap-guides";

export const CanvasStageOverlays = () => {
  usePerformanceRenderCounter(PERF_COUNTERS.renderCanvasStageOverlay);

  return (
    <>
      <CanvasHoverPreview />
      <CanvasRasterCropOverlay />
      <CanvasSnapGuides />
      <CanvasQuickMaskOverlay />
      <CanvasPixelSelectionOverlay />
      <FreeTransform />
      <CanvasPixelSelectionTransformOverlay />
    </>
  );
};
