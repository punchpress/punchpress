export {
  defineRasterBrushPreset,
  getRasterBrushPreset,
  PUNCHPRESS_RASTER_BRUSH_PRESET_VERSION,
  RASTER_BRUSH_PRESETS,
  type RasterBrushPreset,
  type RasterBrushPresetSettings,
} from "./brush-preset";
export {
  BRUSH_SIZE_RANGE,
  DEFAULT_BRUSH_SETTINGS,
  getSteppedBrushSize,
  normalizeBrushSettings,
} from "./brush-settings";
export {
  getImageLocalPoint,
  getRasterTargetState,
  materializeBrushTarget,
  type RasterTargetState,
  resolveBrushTargetState,
} from "./brush-target";
export { TRANSPARENT_1PX_PNG_DATA_URL } from "./brush-target-materialize";
export {
  getSampledBrushTipAsset,
  type SampledBrushTipAsset,
} from "./brush-tip-assets";
export type {
  RasterBrushTip,
  RasterCommit,
  RasterDab,
  RasterDirtyRegion,
  RasterHistoryPatch,
  RasterMatrix,
  RasterNodeSnapshot,
  RasterOperation,
  RasterPixelSize,
  RasterPlaneLayer,
  RasterPlaneMask,
  RasterPlaneMaskOperation,
  RasterPlanePixels,
  RasterPoint,
  RasterPresentationListener,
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
export type { EditorRasterApi } from "./editor-raster-api";
export {
  compareRasterDabsExact,
  compareRasterDabsTolerant,
  RASTER_FIDELITY_FIXTURE_VERSION,
  type RasterFidelityComparison,
  type RasterFidelityFixture,
  type RasterFidelityFixtureSuite,
} from "./fidelity";
export { MaskStrokeSession } from "./masks/mask-stroke-session";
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
export {
  contoursToSvgPath,
  traceMaskContours,
} from "./pixel-selection/contour";
export { createEdgeMap, type EdgeMap } from "./pixel-selection/edge-map";
export type { SelectionEditResult } from "./pixel-selection/generative-edit";
export { snapToEdge, traceLiveWire } from "./pixel-selection/live-wire";
export { getMaskCoverage, type SelectionMode } from "./pixel-selection/mask";
export { MODIFY_LIMITS, type ModifyCommand } from "./pixel-selection/modify";
export { pastePixels } from "./pixel-selection/pixel-layers";
export type {
  FillContents,
  FillOptions,
} from "./pixel-selection/pixel-operations";
export type {
  PixelSelectionEditRequest,
  PixelSelectionHost,
} from "./pixel-selection/pixel-selection-host";
export type { PixelSelectionManager } from "./pixel-selection/pixel-selection-manager";
export { resolvePixelTarget } from "./pixel-selection/pixel-target";
export {
  planeToWorldPoint,
  type SelectionPlane,
  worldToPlanePoint,
} from "./pixel-selection/plane";
export { preparePlaneLayer } from "./pixel-selection/plane-layer";
export {
  createQuickMaskBuffer,
  finishQuickMaskBuffer,
  getQuickMaskPaintValue,
  paintQuickMaskDabs,
} from "./pixel-selection/quick-mask-paint";
export { getEllipsePoints } from "./pixel-selection/rasterize";
export { samplePlane } from "./pixel-selection/sample-plane";
export {
  captureSamplingBasis,
  quickSelectMask,
} from "./pixel-selection/sampling-commands";
export {
  DEFAULT_SELECTION_TOOL_SETTINGS,
  getSelectionModeSetting,
  isPixelSelectionTool,
  LASSO_KINDS,
  type LassoKind,
  type MagneticLassoSettings,
  PIXEL_SELECTION_TOOL_IDS,
  type SelectionToolSettings,
} from "./pixel-selection/selection-tool-settings";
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
export {
  composeRasterHistoryPatches,
  expandFrameRasterToBounds,
  expandFrameRasterToDirtyRegion,
} from "./raster-stroke-expansion";
export {
  ensureResidentRasterSurface,
  getLockedTargetProjection,
  getRasterStrokeTarget,
  makeRasterSessionIdempotent,
  type ManagedRasterStrokeSession,
  type RasterStrokeRuntimeSession,
  recordRasterDebugEvent,
  unionRasterBounds,
} from "./raster-stroke-helpers";
export { extendResidentSurface } from "./raster-surface-extension";
export { getRasterBoxResizeUpdate } from "./resize";
export { getRasterStrokeReach } from "./settings";
export {
  getClipboardImage,
  snapshotRasterNode,
  withRasterSnapshot,
} from "./snapshot-raster-node";
export {
  clipRasterSegmentToTarget,
  createRasterStroke,
  type RasterStroke,
} from "./stroke";

export {
  createMask as createLayerSelection,
  trimMask as trimLayerSelection,
} from "./pixel-selection/mask";
export {
  getPlaneToWorldMatrix,
  resolveSelectionPlane,
} from "./pixel-selection/plane";
export { insertLayerAbove } from "./pixel-selection/plane-raster-layer";
