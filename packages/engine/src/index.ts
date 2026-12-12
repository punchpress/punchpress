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
} from "./document/external-content/external-content";
export { importSvg } from "./document/import/svg/import-svg";
export type {
  SvgImportIssue,
  SvgImportOptions,
  SvgImportResult,
} from "./document/import/svg/svg-import-types";
export {
  type CollaboratorState,
  getCollaboratorState,
  isCursorInViewport,
} from "./collaboration/collaborators";
export { getCollaboratorColor } from "./collaboration/collaborator-color";
export type { PunchAssetStore } from "./document/assets/asset-manager";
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
} from "./collaboration/comments/comment-agent";
export { getAnchorPinPoint as getCommentAnchorPoint } from "./collaboration/comments/anchor-geometry";
export type { CommentPin } from "./collaboration/comments/comment-pins";
export {
  type CommentAuthor,
  type CommentThreadStatus,
  getCommentAuthorName,
  isAgentAuthorId,
} from "./collaboration/comments/comment-store";
export {
  buildEffectFilter,
  type EffectPresentation,
  getEffectRegion,
} from "./appearance/effects/effect-filter";
export type { SelectionEffects } from "./appearance/effects/effect-inspection";
export {
  appendEffectRecipe,
  EFFECT_RECIPES,
  type EffectRecipe,
} from "./appearance/effects/effect-recipes";
export {
  createOutputInkReader,
  getEditorInkSource,
} from "./nodes/render-tree/output-ink";
export { canExtrude } from "./appearance/effects/effect-commands";
export type { DropShadow, Effect } from "./appearance/effects/effect-model";
export { getLeafEffectPresentation } from "./appearance/effects/effect-owner";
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
export { ACTIONS, type EditorAction } from "./document/actions/editor-actions";
export { Editor } from "./editor";
export type * from "./document/options/option-types";
export {
  isInvalidOptionValue,
  parseOptionValue,
} from "./document/options/parse-option-value";
export { getOptionSpec } from "./document/options/selection-options";
export { TOOL_DEFINITIONS, type ToolId } from "./tools/tool-definitions";
export {
  getNodePropertySupport,
  getSelectionProperties,
  getSelectionPropertiesKey,
  getSelectionPropertiesSnapshot,
  setSelectionColor,
  setSelectionProperty,
} from "./selection/inspection/selection-properties";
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
export {
  incrementPerfCounter,
  measurePerf,
  type PerfSpanSample,
  recordPerfSpan,
  setPerfLogConfig,
  setPerfSink,
} from "./document/perf/perf-hooks";
export {
  PERF_COUNTERS,
  PERF_SPANS,
  type PerfCounterName,
  type PerfSpanLabel,
} from "./document/perf/perf-labels";
export {
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "./nodes/primitives/dom";
export {
  getResizeCorner,
  getScaledImageNodeUpdate,
} from "./nodes/primitives/group-resize";
export {
  clamp,
  format,
  round,
  toNumber,
  toSafeHex,
} from "./nodes/primitives/math";
export {
  GESTURE_TOLERANCES_PX,
  type GestureTolerance,
  getGestureTolerancePx,
  getGestureToleranceSquared,
  getPointerDistancePx,
  getPointerDistanceSquared,
  hasPointerMovedAtLeast,
  hasPointerMovedWithin,
  isPointerDistanceAtLeast,
  isPointerDistanceWithin,
} from "./nodes/primitives/pointer-distance";
export {
  getNodeLocalPoint,
  getNodeRotationCenter,
  getNodeWorldPoint,
} from "./nodes/primitives/rotation";
export {
  defineRasterBrushPreset,
  getRasterBrushPreset,
  PUNCHPRESS_RASTER_BRUSH_PRESET_VERSION,
  RASTER_BRUSH_PRESETS,
  type RasterBrushPreset,
  type RasterBrushPresetSettings,
} from "./raster/brush-preset";
export {
  getSampledBrushTipAsset,
  type SampledBrushTipAsset,
} from "./raster/brush-tip-assets";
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
export {
  getMaskCoverage,
  type SelectionMode,
} from "./raster/pixel-selection/mask";
export {
  MODIFY_LIMITS,
  type ModifyCommand,
} from "./raster/pixel-selection/modify";
export { preparePlaneLayer } from "./raster/pixel-selection/plane-layer";
export type { SelectionChannel } from "./raster/pixel-selection/channels";
export {
  PIXEL_SELECTION_COMMAND_IDS,
  type PixelSelectionCommandId,
  type PixelSelectionDialogId,
} from "./raster/pixel-selection/commands";
export type { SelectionEditResult } from "./raster/pixel-selection/generative-edit";
export type {
  PixelSelectionEditRequest,
  PixelSelectionHost,
} from "./raster/pixel-selection/pixel-selection-host";
export type {
  FillContents,
  FillOptions,
} from "./raster/pixel-selection/pixel-operations";
export {
  getModifierMode,
  isPixelSelectionTool,
} from "./tools/selection/selection-gesture";
export type { LassoKind } from "./tools/selection/selection-tool-settings";
export { COLOR_RANGE_FUZZINESS } from "./raster/pixel-selection/color-range";
export type { ColorRangeState } from "./raster/pixel-selection/color-range-session";
export {
  getCroppedImageNode,
  MAX_RASTER_CROP_AREA,
  MAX_RASTER_CROP_DIMENSION,
  normalizeRasterCropRect,
  type RasterCropRect,
} from "./raster/crop";
export { createRasterDabGenerator } from "./raster/dab-generator";
export { getRasterDabSpacing } from "./raster/dab-spacing";
export {
  compareRasterDabsExact,
  compareRasterDabsTolerant,
  RASTER_FIDELITY_FIXTURE_VERSION,
  type RasterFidelityComparison,
  type RasterFidelityFixture,
  type RasterFidelityFixtureSuite,
} from "./raster/fidelity";
export {
  createRasterOperationRecorder,
  type RasterOperationRecorder,
  type RecordedRasterCommit,
} from "./raster/operation-recorder";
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
} from "./raster/presentation";
export { createRasterStroke, type RasterStroke } from "./raster/stroke";
export type {
  ContinuousZoomEndReason,
  ContinuousZoomOwner,
  ContinuousZoomSession,
} from "./viewport/continuous-zoom";
export type {
  PreviewPresentationPlan,
  PreviewTarget,
} from "./nodes/render-tree/preview-placement";
export {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
} from "./nodes/render-tree/composite-plan";
export type {
  RenderComposite,
  RenderItem,
  RenderLayer,
  RenderLeaf,
  RenderTree,
} from "./nodes/render-tree/render-tree";
export {
  includesPathPoint,
  isSamePathPoint,
  normalizePathPoint,
  normalizePathPointSelection,
  toPathPointKey,
} from "./document/state/store/path/path-point-selection";
export type { PenHoverIntent, PenHoverState } from "./tools/pen-tool-types";
export {
  getNodeLocalMatrix,
  getNodeLocalTransformBounds,
  invertMatrix,
  multiplyMatrix,
} from "./selection/transform/node-transform-matrix";
export {
  getPixelGridTarget,
  type PixelGridTarget,
} from "./viewport/pixel-grid-target";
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
} from "./nodes/fonts/project-fonts";
