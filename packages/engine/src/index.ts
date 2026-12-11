// biome-ignore-all lint/performance/noBarrelFile: package root public API

export {
  DEFAULT_VECTOR_STROKE_LINE_CAP,
  DEFAULT_VECTOR_STROKE_LINE_JOIN,
  DEFAULT_VECTOR_STROKE_MITER_LIMIT,
} from "@punchpress/punch-schema";
export type {
  AppearanceList,
  AppearanceSlot,
} from "./appearance/appearance-commands";
export {
  buildAppearanceElements,
  type SvgElement,
} from "./appearance/appearance-elements";
export {
  areAppearancesEqual,
  createSolidAppearance,
} from "./appearance/appearance-layers";
export { resolveDrawPaint } from "./appearance/appearance-paint-servers";
export type {
  ExternalContent,
  ExternalContentHandler,
} from "./external-content/external-content";
export { importSvg } from "./import/svg/import-svg";
export type {
  SvgImportIssue,
  SvgImportOptions,
  SvgImportResult,
} from "./import/svg/svg-import-types";
export {
  type CollaboratorState,
  getCollaboratorState,
  isCursorInViewport,
} from "./collaboration/collaborators";
export { getCollaboratorColor } from "./collaboration/collaborator-color";
export type { PunchAssetStore } from "./managers/asset-manager";
export {
  createPresenceState,
  type PresenceUser,
} from "./collaboration/presence-state";
export {
  answerComment,
  type CommentAgentResult,
  type CommentRefusal,
  type CommentTarget,
  readComments,
  writeComment,
} from "./comments/comment-agent";
export { getAnchorPinPoint as getCommentAnchorPoint } from "./comments/anchor-geometry";
export type { CommentPin } from "./comments/comment-pins";
export {
  type CommentAuthor,
  type CommentThreadStatus,
  getCommentAuthorName,
  isAgentAuthorId,
} from "./comments/comment-store";
export {
  buildEffectFilter,
  type EffectPresentation,
  getEffectRegion,
} from "./effects/effect-filter";
export type { SelectionEffects } from "./effects/effect-inspection";
export { appendEffectRecipe, EFFECT_RECIPES, type EffectRecipe } from "./effects/effect-recipes";
export { createOutputInkReader, getEditorInkSource } from "./render-tree/output-ink";
export { canExtrude } from "./effects/effect-commands";
export type { DropShadow, Effect } from "./effects/effect-model";
export { getLeafEffectPresentation } from "./effects/effect-owner";
export {
  buildAppearanceObjects,
  getAppearanceDraws,
  getAppearancePasses,
  getPrimaryPaint,
} from "./appearance/appearance-render-plan";
export type {
  Appearance,
  AppearanceDraw,
  AppearanceObject,
  AppearancePass,
  AppearancePath,
  Bounds,
  FillLayer,
  Paint,
  StrokeLayer,
} from "./appearance/appearance-types";
export { getNodeAppearance } from "./appearance/node-appearance";
export {
  convertPaint,
  getGradientAngle,
  insertGradientStop,
  removeGradientStop,
  rotateGradientTo,
  sampleGradient,
} from "./appearance/paint";
export {
  ARTBOARD_HEIGHT,
  ARTBOARD_WIDTH,
  MAX_ZOOM,
  MIN_ZOOM,
  UI_ACCENT,
  WARP_TEXT_NODE_KIND,
} from "./constants";
export { offsetEditablePathPoints } from "./document/path/editable-path-actions";
export { setVectorPathComposition } from "./document/path/path-composition-actions";
export {
  canMakeCompoundPath,
  canReleaseCompoundPath,
  makeCompoundPath,
  releaseCompoundPath,
} from "./document/path/path-compound-actions";
export {
  canJoinCurves,
  canMergeCurves,
  canSeparateCurves,
  hasMixedCurveStyles,
  joinCurves,
  mergeCurves,
  separateCurves,
} from "./document/path/path-curve-actions";
export {
  insertComponentNodes,
  recipeToComponentNodes,
} from "./document/recipe-component-nodes";
export { ACTIONS, type EditorAction } from "./actions/editor-actions";
export { Editor } from "./editor";
export type {
  BoolOptionSpec,
  ColorOptionSpec,
  EnumOptionSpec,
  FontOptionSpec,
  NumberOptionSpec,
  OptionGroup,
  OptionScope,
  OptionScrub,
  OptionSpec,
  OptionState,
  SharedValue,
} from "./options/option-types";
export {
  isInvalidOptionValue,
  parseOptionValue,
} from "./options/parse-option-value";
export { getOptionSpec } from "./options/selection-options";
export {
  TOOL_DEFINITIONS,
  type ToolId,
} from "./tools/tool-definitions";
export {
  getNodePropertySupport,
  getSelectionProperties,
  getSelectionPropertiesKey,
  getSelectionPropertiesSnapshot,
  setSelectionColor,
  setSelectionProperty,
} from "./inspection/selection-properties";
export { isTransparentArtboardBackground } from "./nodes/artboard/artboard-background";
export { createDefaultArtboardNode } from "./nodes/artboard/model";
export { BRUSH_SIZE_RANGE } from "./tools/brush-settings";
export { createDefaultEmptyNode } from "./nodes/empty/model";
export { createDefaultGroupNode } from "./nodes/group/model";
export { createDefaultImageNode } from "./nodes/image/model";
export { getNodeSourceKind } from "./nodes/node-capabilities";
export {
  getAncestorNodeIds,
  getChildNodeIds,
  getChildNodes,
  getDescendantLeafNodeIds,
  getSubtreeNodeIds,
  getTreeScopeParentId,
  isArtboardNode,
  isContainerNode,
  isDescendantOf,
  isEmptyNode,
  isGroupNode,
  isImageNode,
  isPathNode,
  isShapeNode,
  isTextNode,
  isVectorNode,
  rebuildTreeOrder,
} from "./nodes/node-tree";
export { isEditableCurveNode } from "./selection/marquee-select";
export { createDefaultPathNode } from "./nodes/path/model";
export {
  getPathNodeContour,
  getPathNodeContourCount,
  getPathNodeContours,
  getPathNodePrimaryContour,
  normalizePathNodeContours,
  withPathNodeContours,
} from "./nodes/path/path-contours";
export { createDefaultShapeNode } from "./nodes/shape/model";
export {
  ARCH_BEND_LIMIT,
  createDefaultNode,
  createId,
  DEFAULT_SLANT_RISE,
  getDefaultWarp,
  getNodeCssTransform,
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeTransform,
  getNodeX,
  getNodeY,
  isNodeVisible,
  WAVE_CYCLES_MAX,
  WAVE_CYCLES_MIN,
  withNodeTransform,
} from "./nodes/text/model";
export { resolveTrackingPx, TEXT_TRACKING_RANGE } from "./nodes/text/tracking";
export {
  estimateBounds,
  inflateBounds,
  layoutGlyphs,
} from "./nodes/text/warp-layout";
export { VECTOR_ANCHOR_INTERACTION_RADIUS_PX } from "./nodes/vector/interaction-constants";
export {
  createDefaultVectorContainerNode,
  createDefaultVectorNode,
} from "./nodes/vector/model";
export {
  getVectorPathCursorMode,
  isVectorPathPointRole,
} from "./nodes/vector/path-edit-interaction";
export {
  setVectorPointHandlesFromAnchorDrag,
  setVectorPointType,
  updateVectorPointHandle,
} from "./nodes/vector/point-edit";
export { insertVectorPoint } from "./nodes/vector/point-insert";
export {
  getStableVectorCornerRadiusMax,
  getUniformVectorCornerRadius,
  getVectorPointCornerControl,
  setAllVectorPointCornerRadii,
  setVectorPointCornerRadius,
} from "./nodes/vector/vector-corner-controls";
export type { PerfSpanSample } from "./perf/perf-hooks";
export {
  incrementPerfCounter,
  measurePerf,
  recordPerfSpan,
  setPerfLogConfig,
  setPerfSink,
} from "./perf/perf-hooks";
export type { PerfCounterName, PerfSpanLabel } from "./perf/perf-labels";
export { PERF_COUNTERS, PERF_SPANS } from "./perf/perf-labels";
export {
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "./primitives/dom";
export {
  getResizeCorner,
  getScaledImageNodeUpdate,
} from "./primitives/group-resize";
export { clamp, format, round, toNumber, toSafeHex } from "./primitives/math";
export type { GestureTolerance } from "./primitives/pointer-distance";
export {
  GESTURE_TOLERANCES_PX,
  getGestureTolerancePx,
  getGestureToleranceSquared,
  getPointerDistancePx,
  getPointerDistanceSquared,
  hasPointerMovedAtLeast,
  hasPointerMovedWithin,
  isPointerDistanceAtLeast,
  isPointerDistanceWithin,
} from "./primitives/pointer-distance";
export {
  getNodeLocalPoint,
  getNodeRotationCenter,
  getNodeWorldPoint,
} from "./primitives/rotation";
export type {
  RasterBrushPreset,
  RasterBrushPresetSettings,
} from "./raster/brush-preset";
export {
  defineRasterBrushPreset,
  getRasterBrushPreset,
  PUNCHPRESS_RASTER_BRUSH_PRESET_VERSION,
  RASTER_BRUSH_PRESETS,
} from "./raster/brush-preset";
export type { SampledBrushTipAsset } from "./raster/brush-tip-assets";
export { getSampledBrushTipAsset } from "./raster/brush-tip-assets";
export type {
  RasterBrushTip,
  RasterCommit,
  RasterDab,
  RasterDirtyRegion,
  RasterOperation,
  RasterMatrix,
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
} from "./raster/contracts";
export type { RasterCropRect } from "./raster/crop";
export { getMaskCoverage } from "./pixel-selection/mask";
export {
  MODIFY_LIMITS,
  type ModifyCommand,
} from "./pixel-selection/modify";
export { preparePlaneLayer } from "./pixel-selection/plane-layer";
export type { SelectionChannel } from "./pixel-selection/channels";
export {
  PIXEL_SELECTION_COMMAND_IDS,
  type PixelSelectionCommandId,
  type PixelSelectionDialogId,
} from "./pixel-selection/commands";
export type { SelectionEditResult } from "./pixel-selection/generative-edit";
export type {
  PixelSelectionEditRequest,
  PixelSelectionHost,
} from "./pixel-selection/pixel-selection-host";
export type {
  FillContents,
  FillOptions,
} from "./pixel-selection/pixel-operations";
export {
  getModifierMode,
  isPixelSelectionTool,
} from "./tools/selection/selection-gesture";
export type { SelectionMode } from "./pixel-selection/mask";
export type { LassoKind } from "./tools/selection/selection-tool-settings";
export { COLOR_RANGE_FUZZINESS } from "./pixel-selection/color-range";
export type { ColorRangeState } from "./pixel-selection/color-range-session";
export {
  getCroppedImageNode,
  MAX_RASTER_CROP_AREA,
  MAX_RASTER_CROP_DIMENSION,
  normalizeRasterCropRect,
} from "./raster/crop";
export { createRasterDabGenerator } from "./raster/dab-generator";
export { getRasterDabSpacing } from "./raster/dab-spacing";
export type {
  RasterFidelityComparison,
  RasterFidelityFixture,
  RasterFidelityFixtureSuite,
} from "./raster/fidelity";
export {
  compareRasterDabsExact,
  compareRasterDabsTolerant,
  RASTER_FIDELITY_FIXTURE_VERSION,
} from "./raster/fidelity";
export type {
  RasterOperationRecorder,
  RecordedRasterCommit,
} from "./raster/operation-recorder";
export { createRasterOperationRecorder } from "./raster/operation-recorder";
export type {
  RasterPixelFootprint,
  RasterPixelFootprintOptions,
  RasterSampling,
} from "./raster/presentation";
export {
  getRasterPixelFootprint,
  getRasterSampling,
  PIXEL_GRID_SCREEN_PIXEL_THRESHOLD,
  RASTER_MAGNIFIED_SCREEN_PIXEL_THRESHOLD,
  shouldShowPixelGrid,
  shouldUseFullResolutionRasterSource,
} from "./raster/presentation";
export type { RasterStroke } from "./raster/stroke";
export { createRasterStroke } from "./raster/stroke";
export type {
  ContinuousZoomEndReason,
  ContinuousZoomOwner,
  ContinuousZoomSession,
} from "./viewport/continuous-zoom";
export type {
  PreviewPresentationPlan,
  PreviewTarget,
} from "./render-tree/preview-placement";
export {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
} from "./render-tree/composite-plan";
export type {
  RenderComposite,
  RenderItem,
  RenderLayer,
  RenderLeaf,
  RenderTree,
} from "./render-tree/render-tree";
export {
  includesPathPoint,
  isSamePathPoint,
  normalizePathPoint,
  normalizePathPointSelection,
  toPathPointKey,
} from "./state/store/path/path-point-selection";
export type { PenHoverIntent, PenHoverState } from "./tools/pen-tool-types";
export {
  getNodeLocalMatrix,
  getNodeLocalTransformBounds,
  invertMatrix,
  multiplyMatrix,
} from "./transform/node-transform-matrix";
export type { PixelGridTarget } from "./viewport/pixel-grid-target";
export { getPixelGridTarget } from "./viewport/pixel-grid-target";
export {
  type ExportDocument,
  type ExportRegion,
  exportArtboardSvg,
  exportDesignDocument,
  exportRegionSvg,
  getNodeExportBounds,
  saveDesignDocumentSvg,
} from "./document/export";
export type { BakedNodeVisual } from "./document/svg-export/export-context";
export {
  buildFolderWorkspaceBundle,
  type BuildFolderWorkspaceOptions,
  type FolderWorkspaceBundle,
  type OpenedFolderContents,
  type OpenedFolderFontFile,
  type OpenedFolderVisualFile,
  type ParsedFolderWorkspaceResult,
  parseFolderWorkspace,
  WORKSPACE_COMMENTS_FILE_NAME,
} from "./document/svg-document/folder-workspace";
export {
  buildFrameExportBundle,
  type BuildFrameExportBundleOptions,
  type FrameExportBundle,
  type FrameExportEntry,
} from "./document/svg-document/frame-export-bundle";
export {
  MULTI_FILE_FRAME_GAP,
  type OpenedMultiFileCanvas,
  type OpenedMultiFileItem,
  type ParsedMultiFileCanvasResult,
  parseMultiFileCanvas,
} from "./document/svg-document/multi-file-open";
export {
  type ExternalVisualEditInfo,
  type FrameOverride,
  isPunchPressSvg,
  type ParsedSvgDocument,
  type ParseSvgDocumentOptions,
  parseSvgDocument,
} from "./document/svg-document/parse-svg-document";
export {
  createShadowRecoverySnapshot,
  restoreFromShadowRecoverySnapshot,
  type ShadowRecoverySnapshot,
} from "./document/svg-document/shadow-recovery";
export {
  parseProjectFontEntry,
  type ProjectFontEntry,
  type ProjectFontInput,
} from "./fonts/project-fonts";
