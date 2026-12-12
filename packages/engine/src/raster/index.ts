export {
  defineRasterBrushPreset,
  getRasterBrushPreset,
  PUNCHPRESS_RASTER_BRUSH_PRESET_VERSION,
  RASTER_BRUSH_PRESETS,
  type RasterBrushPreset,
  type RasterBrushPresetSettings,
} from "./brush-preset";
export {
  getSampledBrushTipAsset,
  type SampledBrushTipAsset,
} from "./brush-tip-assets";
export type {
  RasterBrushTip,
  RasterCommit,
  RasterDab,
  RasterDirtyRegion,
  RasterMatrix,
  RasterOperation,
  RasterPixelSize,
  RasterPlaneLayer,
  RasterPlaneMask,
  RasterPlaneMaskOperation,
  RasterPlanePixels,
  RasterPoint,
  RasterRect,
  RasterStrokeContext,
  RasterStrokeSelection,
  RasterStrokeSettings,
  RasterSurface,
  RasterSurfaceResolver,
  RasterSurfaceSession,
  RasterTarget,
} from "./contracts";
export {
  getCroppedImageNode,
  MAX_RASTER_CROP_AREA,
  MAX_RASTER_CROP_DIMENSION,
  normalizeRasterCropRect,
  type RasterCropRect,
} from "./crop";
export { createRasterDabGenerator } from "./dab-generator";
export { getRasterDabSpacing } from "./dab-spacing";
export {
  compareRasterDabsExact,
  compareRasterDabsTolerant,
  RASTER_FIDELITY_FIXTURE_VERSION,
  type RasterFidelityComparison,
  type RasterFidelityFixture,
  type RasterFidelityFixtureSuite,
} from "./fidelity";
export {
  createRasterOperationRecorder,
  type RasterOperationRecorder,
  type RecordedRasterCommit,
} from "./operation-recorder";
export type { SelectionChannel } from "./pixel-selection/channels";
export { COLOR_RANGE_FUZZINESS } from "./pixel-selection/color-range";
export type { ColorRangeState } from "./pixel-selection/color-range-session";
export {
  PIXEL_SELECTION_COMMAND_IDS,
  type PixelSelectionCommandId,
  type PixelSelectionDialogId,
} from "./pixel-selection/commands";
export type { SelectionEditResult } from "./pixel-selection/generative-edit";
export { getMaskCoverage, type SelectionMode } from "./pixel-selection/mask";
export { MODIFY_LIMITS, type ModifyCommand } from "./pixel-selection/modify";
export type {
  FillContents,
  FillOptions,
} from "./pixel-selection/pixel-operations";
export type {
  PixelSelectionEditRequest,
  PixelSelectionHost,
} from "./pixel-selection/pixel-selection-host";
export { preparePlaneLayer } from "./pixel-selection/plane-layer";
export {
  getRasterPixelFootprint,
  getRasterSampling,
  PIXEL_GRID_SCREEN_PIXEL_THRESHOLD,
  RASTER_MAGNIFIED_SCREEN_PIXEL_THRESHOLD,
  type RasterPixelFootprint,
  type RasterPixelFootprintOptions,
  type RasterSampling,
  shouldShowPixelGrid,
  shouldUseFullResolutionRasterSource,
} from "./presentation";
export { createRasterStroke, type RasterStroke } from "./stroke";
