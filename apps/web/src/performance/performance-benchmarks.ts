import {
  appearanceDraggingPlainBenchmark,
  appearanceNestedGroupsDraggingBenchmark,
} from "./benchmarks/appearance-benchmark";
import { appearanceViewportBenchmarks } from "./benchmarks/appearance-viewport-benchmark";
import { compoundVectorDragBenchmark } from "./benchmarks/compound-vector-drag-benchmark";
import { dropShadowBenchmarks } from "./benchmarks/drop-shadow-benchmark";
import { groupActionBenchmarks } from "./benchmarks/group-action-benchmark";
import { idleSoakBenchmark } from "./benchmarks/idle-soak-benchmark";
import {
  largeSvgDeselectBenchmark,
  largeSvgHoverBenchmark,
  largeSvgPanBenchmark,
  largeSvgPointerDeselectBenchmark,
  largeSvgPointerDragBenchmark,
  largeSvgResizeBenchmark,
  largeSvgRotateBenchmark,
  largeSvgSelectBenchmark,
  largeSvgSelectionColorBenchmark,
  largeSvgTextDeselectBenchmark,
  largeSvgViewportBenchmark,
} from "./benchmarks/large-svg-benchmark";
import {
  rasterCanvas2dBenchmark,
  rasterCanvas2dExtremeDiagonalBenchmark,
  rasterCanvas2dSquareBenchmark,
  rasterHighZoomBenchmark,
  rasterHighZoomBrushBenchmark,
  rasterLargestSupportedPlaneBenchmark,
  rasterResizeBenchmark,
} from "./benchmarks/raster-canvas2d-benchmark";
import {
  rasterFrameBrushBenchmark,
  rasterFrameBrushStablePlaneBenchmark,
} from "./benchmarks/raster-frame-brush-benchmark";
import { rasterNewLayerBrushColdBenchmark } from "./benchmarks/raster-new-layer-brush-benchmark";
import { shapeDragBenchmarkLarge } from "./benchmarks/square-drag-benchmark";
import { strokeAlignmentBenchmarks } from "./benchmarks/stroke-alignment-benchmark";
import {
  textDragBenchmark,
  textDragBenchmarkLarge,
} from "./benchmarks/text-drag-benchmark";
import {
  largeSvgPathPointDragBenchmark,
  simpleVectorPathPointDragBenchmark,
} from "./benchmarks/vector-path-point-benchmark";
import { workflowCreativeSessionBenchmark } from "./benchmarks/workflow-creative-session-benchmark";

export const performanceBenchmarks = [
  largeSvgPointerDragBenchmark,
  largeSvgViewportBenchmark,
  largeSvgPanBenchmark,
  largeSvgResizeBenchmark,
  largeSvgRotateBenchmark,
  largeSvgSelectBenchmark,
  largeSvgSelectionColorBenchmark,
  largeSvgHoverBenchmark,
  largeSvgDeselectBenchmark,
  largeSvgPointerDeselectBenchmark,
  largeSvgTextDeselectBenchmark,
  largeSvgPathPointDragBenchmark,
  simpleVectorPathPointDragBenchmark,
  rasterCanvas2dBenchmark,
  rasterCanvas2dExtremeDiagonalBenchmark,
  rasterCanvas2dSquareBenchmark,
  rasterResizeBenchmark,
  rasterFrameBrushBenchmark,
  rasterFrameBrushStablePlaneBenchmark,
  rasterNewLayerBrushColdBenchmark,
  rasterHighZoomBrushBenchmark,
  rasterHighZoomBenchmark,
  rasterLargestSupportedPlaneBenchmark,
  compoundVectorDragBenchmark,
  ...appearanceViewportBenchmarks,
  appearanceDraggingPlainBenchmark,
  appearanceNestedGroupsDraggingBenchmark,
  ...strokeAlignmentBenchmarks,
  ...dropShadowBenchmarks,
  ...groupActionBenchmarks,
  workflowCreativeSessionBenchmark,
  idleSoakBenchmark,
  shapeDragBenchmarkLarge,
  textDragBenchmark,
  textDragBenchmarkLarge,
];

export const findPerformanceBenchmark = (benchmarkId: string) => {
  return performanceBenchmarks.find(
    (benchmark) => benchmark.id === benchmarkId
  );
};
