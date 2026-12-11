import { MAIN_LANE } from "@punchpress/store";
import {
  createDefaultExternalContentHandlers,
  type ExternalContent,
  type ExternalContentHandler,
  type ExternalContentType,
} from "./external-content/external-content";
import { getNodeX } from "./nodes/text/model";
import { getTextCaretStops } from "./nodes/text/text-caret-stops";
import {
  getCharacterStyle as getEditorCharacterStyle,
  handleCharacterAdjustmentKeyDown,
  kern as kernEditingCharacters,
  setCharacterStyle as setEditorCharacterStyle,
  shiftBaseline as shiftEditingBaseline,
} from "./editing/character-adjustments";
import {
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  type LocalFontDescriptor,
  type LocalFontOption,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import {
  type AppearanceList,
  type AppearanceSlot,
  addFill as addEditorFill,
  addStroke as addEditorStroke,
  getAppearanceGradientAngle as getEditorAppearanceGradientAngle,
  moveAppearanceLayer as moveEditorAppearanceLayer,
  removeAppearanceLayer as removeEditorAppearanceLayer,
  setAppearance as setEditorAppearance,
  setGradientAngle as setEditorGradientAngle,
  setPaintKind as setEditorPaintKind,
  updateAppearanceLayer as updateEditorAppearanceLayer,
} from "./appearance/appearance-commands";
import {
  addEffect as addEditorEffect,
  moveEffect as moveEditorEffect,
  removeEffect as removeEditorEffect,
  setEffects as setEditorEffects,
  updateEffect as updateEditorEffect,
} from "./effects/effect-commands";
import {
  getEffect as getEditorEffect,
  getEffectIds as getEditorEffectIds,
  getSelectionEffects as getEditorSelectionEffects,
} from "./effects/effect-inspection";
import type { Effect } from "./effects/effect-model";
import {
  canAlignStrokes as canEditorAlignStrokes,
  getAppearanceLayer as getEditorAppearanceLayer,
  getAppearanceLayerIds as getEditorAppearanceLayerIds,
  getPrimaryStrokeStyle as getEditorPrimaryStrokeStyle,
  getSelectionAppearance as getEditorSelectionAppearance,
} from "./appearance/appearance-inspection";
import {
  getSelectionColorList as getEditorSelectionColorList,
  getSelectionInspection as getEditorSelectionInspection,
  getSelectionProperty as getEditorSelectionProperty,
} from "./inspection/selection-inspection";
import type { Appearance } from "./appearance/appearance-types";
import {
  copySelection as copyEditorSelection,
  pasteClipboardContent as pasteEditorClipboardContent,
  pasteText as pasteEditorText,
} from "./clipboard/clipboard-actions";
import { resetPasteSequence as resetEditorPasteSequence } from "./clipboard/clipboard-placement";
import { UI_ACCENT } from "./constants";
import { getEditorDebugDump } from "./debug-dump";
import {
  buildFolderWorkspaceAsync as buildEditorFolderWorkspaceAsync,
  buildFrameExportBundleAsync as buildEditorFrameExportBundleAsync,
  createDocumentShadowRecoverySnapshotAsync as createEditorShadowRecoverySnapshotAsync,
  newDocument as createNewEditorDocument,
  exportDocument as exportEditorDocument,
  exportSelectedArtboardSvg as exportEditorSelectedArtboardSvg,
  loadDocument as loadEditorDocument,
  loadFolderWorkspace as loadEditorFolderWorkspace,
  loadMultiFileCanvas as loadEditorMultiFileCanvas,
  loadSvgDocument as loadEditorSvgDocument,
  saveDocumentSvgAsync as saveEditorDocumentSvgAsync,
  serializeDocument as serializeEditorDocument,
  serializeDocumentAsync as serializeEditorDocumentAsync,
} from "./document/document-actions";
import type { BakedNodeVisual } from "./document/svg-export/export-context";
import type { OpenedFolderContents } from "./document/svg-document/folder-workspace";
import type { OpenedMultiFileCanvas } from "./document/svg-document/multi-file-open";
import type { ParseSvgDocumentOptions } from "./document/svg-document/parse-svg-document";
import {
  addEmptyLayer as addEditorEmptyLayer,
  bringToFront as bringEditorToFront,
  deleteNode as deleteEditorNode,
  deleteSelected as deleteEditorSelected,
  duplicate as duplicateEditorNodes,
  groupSelected as groupEditorSelected,
  insertNodes as insertEditorNodes,
  moveNodeToParent as moveEditorNodeToParent,
  renameGroup as renameEditorGroup,
  sendToBack as sendEditorToBack,
  setNodeOrder as setEditorNodeOrder,
  toggleVisibility as toggleEditorVisibility,
  ungroup as ungroupEditorNodes,
  updateNode as updateEditorNode,
  updateNodes as updateEditorNodes,
  updateSelectedNode as updateEditorSelectedNode,
} from "./document/node-actions";
import {
  moveSelectedPathPointsBy as moveEditorSelectedPathPointsBy,
  updateEditablePath as updateEditorEditablePath,
  updateVectorContours as updateEditorVectorContours,
} from "./document/path/editable-path-actions";
import {
  applyBooleanOperation as applyEditorBooleanOperation,
  canApplyBooleanOperation as canEditorApplyBooleanOperation,
} from "./document/path/path-boolean-actions";
import { setVectorPathComposition as setEditorVectorPathComposition } from "./document/path/path-composition-actions";
import {
  canMakeCompoundPath as canEditorMakeCompoundPath,
  canReleaseCompoundPath as canEditorReleaseCompoundPath,
  makeCompoundPath as makeEditorCompoundPath,
  releaseCompoundPath as releaseEditorCompoundPath,
} from "./document/path/path-compound-actions";
import {
  canRoundPathPoint as canEditorRoundPathPoint,
  getPathCornerRadiusStableMax as getEditorPathCornerRadiusStableMax,
  getPathCornerRadiusSummary as getEditorPathCornerRadiusSummary,
  getPathPointCornerControl as getEditorPathPointCornerControl,
  getPathPointCornerRadius as getEditorPathPointCornerRadius,
  setPathCornerRadius as setEditorPathCornerRadius,
  setPathPointCornerRadius as setEditorPathPointCornerRadius,
} from "./document/path/path-corner-actions";
import {
  canJoinCurves as canEditorJoinCurves,
  canMergeCurves as canEditorMergeCurves,
  canSeparateCurves as canEditorSeparateCurves,
  hasMixedCurveStyles as editorHasMixedCurveStyles,
  joinCurves as joinEditorCurves,
  mergeCurves as mergeEditorCurves,
  separateCurves as separateEditorCurves,
} from "./document/path/path-curve-actions";
import {
  deletePathPoint as deleteEditorPathPoint,
  deletePathPoints as deleteEditorPathPoints,
  deleteVectorPoint as deleteEditorVectorPoint,
  getPathPointType as getEditorPathPointType,
  getVectorPointType as getEditorVectorPointType,
  insertPathPoint as insertEditorPathPoint,
  insertVectorPoint as insertEditorVectorPoint,
  setPathPointType as setEditorPathPointType,
  setPathPointTypes as setEditorPathPointTypes,
  setVectorPointType as setEditorVectorPointType,
  setVectorPointTypes as setEditorVectorPointTypes,
} from "./document/path/path-point-actions";
import {
  canCloseVectorPathContour as canEditorCloseVectorPathContour,
  canJoinVectorPathEndpoints as canEditorJoinVectorPathEndpoints,
  canSplitVectorPath as canEditorSplitVectorPath,
  closeVectorPathContour as closeEditorVectorPathContour,
  joinVectorPathEndpoints as joinEditorVectorPathEndpoints,
  splitVectorPath as splitEditorVectorPath,
} from "./document/path/path-topology-actions";
import {
  canConvertShapeToPath as canEditorConvertShapeToPath,
  convertShapeToPath as convertEditorShapeToPath,
} from "./document/path/shape-convert-actions";
import {
  addArtboardNode as addEditorArtboardNode,
  addShapeNode as addEditorShapeNode,
  addTextNode as addEditorTextNode,
  addVectorNode as addEditorVectorNode,
  cancelEditing as cancelEditorEditing,
  commitEditing as commitEditorEditing,
  finalizeEditing as finalizeEditorEditing,
  finishEditingIfNeeded as finishEditorEditingIfNeeded,
  setActiveTool as setEditorActiveTool,
  setEditingText as setEditorEditingText,
  startEditing as startEditorEditing,
} from "./editing/editing-actions";
import {
  applyLocalFontCatalog as applyEditorLocalFontCatalog,
  getDefaultFont as getEditorDefaultFont,
  getFontAvailability as getEditorFontAvailability,
  getFontPreviewFamily as getEditorFontPreviewFamily,
  getFontPreviewState as getEditorFontPreviewState,
  getTextFallbackPreview as getEditorTextFallbackPreview,
  initializeLocalFonts as initializeEditorLocalFonts,
  loadLocalFontCatalog as loadEditorLocalFontCatalog,
  preloadFontOptions as preloadEditorFontOptions,
  preloadFonts as preloadEditorFonts,
  requestLocalFonts as requestEditorLocalFonts,
  setBundledFonts as setEditorBundledFonts,
  setLastUsedFont as setEditorLastUsedFont,
  setProjectFonts as setEditorProjectFonts,
} from "./fonts/font-catalog-actions";
import type { ProjectFontInput } from "./fonts/project-fonts";
import {
  createPunchStore,
  DEFAULT_PAGE_ID,
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
  PageRecordType,
  findFontFace,
  getMissingDocumentFonts,
  type PunchFontFace,
  type PunchRecord,
  type PunchSnapshot,
  type PunchStore,
} from "@punchpress/punch-schema";
import { NodeProjection } from "./document/records/node-projection";
import { writeNodesToStore } from "./document/records/write-nodes";
import {
  type HistoryEffect,
  HistoryManager,
  type HistoryMode,
} from "./history/history-manager";
import {
  type DocumentSaveCheckpoint,
  getDocumentSnapshot,
  isDocumentDirty,
  loadDocumentSnapshot,
} from "./document/snapshot";
import {
  AssetManager,
  type PunchAssetStore,
} from "./managers/asset-manager";
import {
  handleCanvasShortcutKeyDown as handleEditorCanvasShortcutKeyDown,
  handleEditingShortcutKeyDown as handleEditorEditingShortcutKeyDown,
  handlePenDirectSelectionModifierDown as handleEditorPenDirectSelectionModifierDown,
  handlePenDirectSelectionModifierUp as handleEditorPenDirectSelectionModifierUp,
  handlePenPointTypeToggleModifierDown as handleEditorPenPointTypeToggleModifierDown,
  handlePenPointTypeToggleModifierUp as handleEditorPenPointTypeToggleModifierUp,
  handleSpaceDown as handleEditorSpaceDown,
  handleSpaceUp as handleEditorSpaceUp,
  handleBlur as handleEditorBlur,
  handleKeyDown as handleEditorKeyDown,
} from "./input/keyboard-shortcuts";
import { getPathEditingInspectorState as getEditorPathEditingInspectorState } from "./inspection/path/path-edit-inspector";
import { getSelectionBooleanOperations as getEditorSelectionBooleanOperations } from "./inspection/selection-boolean-operations";
import {
  beginSelectionColorChange as beginEditorSelectionColorChange,
  cancelSelectionColorChange as cancelEditorSelectionColorChange,
  commitSelectionColorChange as commitEditorSelectionColorChange,
  getSelectionColorPreviewForNode as getEditorSelectionColorPreviewForNode,
  getSelectionColorPreviewNode as getEditorSelectionColorPreviewNode,
  getSelectionColorPreviewValue as getEditorSelectionColorPreviewValue,
  isSelectionColorPreviewAffectingNode as isEditorSelectionColorPreviewAffectingNode,
  updateSelectionColorChange as updateEditorSelectionColorChange,
} from "./inspection/selection-colors";
import {
  getCachedSelectionPropertiesSnapshot as getEditorCachedSelectionPropertiesSnapshot,
  getNodePropertySupport as getEditorNodePropertySupport,
  getSelectionProperties as getEditorSelectionProperties,
  getSelectionPropertiesKey as getEditorSelectionPropertiesKey,
  setSelectionColor as setEditorSelectionColor,
  setSelectionProperty as setEditorSelectionProperty,
} from "./inspection/selection-properties";
import {
  beginSelectionDragInteraction as beginEditorSelectionDragInteraction,
  beginSelectionRotationInteraction as beginEditorSelectionRotationInteraction,
  beginTextPathPositioningInteraction as beginEditorTextPathPositioningInteraction,
  endSelectionDragInteraction as endEditorSelectionDragInteraction,
  endSelectionRotationInteraction as endEditorSelectionRotationInteraction,
  endTextPathPositioningInteraction as endEditorTextPathPositioningInteraction,
  startPathEditing as startEditorPathEditing,
  stopPathEditing as stopEditorPathEditing,
} from "./interaction/interaction-actions";
import {
  clearPathEditingPreview as clearEditorPathEditingPreview,
  commitPathEditingPreview as commitEditorPathEditingPreview,
  getPathEditingPreview as getEditorPathEditingPreview,
  getPathEditingPreviewContours as getEditorPathEditingPreviewContours,
  notifyPathEditingPreviewChanged as notifyEditorPathEditingPreviewChanged,
  setPathEditingPreview as setEditorPathEditingPreview,
  subscribePathEditingPreview as subscribeEditorPathEditingPreview,
} from "./interaction/path-editing-preview";
import { blurEditor, focusEditor } from "./lifecycle/editor-focus";
import { disposeEditor, mountEditor } from "./lifecycle/editor-lifecycle";
import {
  DEFAULT_EDITABLE_FONT_FAMILY,
  FontManager,
} from "./managers/font-manager";
import { GeometryManager } from "./managers/geometry-manager";
import { PixelSelectionManager } from "./managers/pixel-selection-manager";
import type { PixelSelectionHost } from "./pixel-selection/pixel-selection-host";
import { NodeTreeManager } from "./managers/node-tree-manager";
import { VectorRenderSurfaceManager } from "./managers/vector-render-surface-manager";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "./nodes/node-capabilities";
import { isArtboardNode, isGroupNode } from "./nodes/node-tree";
import type {
  OptionGroup,
  OptionScope,
  OptionScrub,
} from "./options/option-types";
import { getSelectionOptions as getEditorSelectionOptions } from "./options/selection-options";
import {
  beginOptionScrub as beginEditorOptionScrub,
  commitOpenOptionScrub,
  setOption as setEditorOption,
} from "./options/set-option";
import { getToolOptions as getEditorToolOptions } from "./options/tool-options";
import { getVectorPathEditingChildId } from "./nodes/vector/vector-path-composition";
import { measurePerf } from "./perf/perf-hooks";
import { PERF_SPANS } from "./perf/perf-labels";
import { beginNodePlacement as beginEditorNodePlacement } from "./placement/node-placement";
import {
  getCanvasTransformOverlayState as getEditorCanvasTransformOverlayState,
  getHoveredNodePreview as getEditorHoveredNodePreview,
  getTextPathOverlayState as getEditorTextPathOverlayState,
  getVectorPathOverlayState as getEditorVectorPathOverlayState,
} from "./queries/canvas-overlay-queries";
import {
  getEditablePathSession as getEditorEditablePathSession,
  getLayerRow as getEditorLayerRow,
  getNodeEditCapabilities as getEditorNodeEditCapabilities,
  getNodeFrame as getEditorNodeFrame,
  getNodeGeometry as getEditorNodeGeometry,
  getNodeHitBounds as getEditorNodeHitBounds,
  getNodeRenderBounds as getEditorNodeRenderBounds,
  getNodeRenderFrame as getEditorNodeRenderFrame,
  getNodeWorldBounds as getEditorNodeWorldBounds,
  getNodeWorldCorners as getEditorNodeWorldCorners,
  getNodeRenderGeometry as getEditorNodeRenderGeometry,
  getNodeResizeMode as getEditorNodeResizeMode,
  getNodeRotateMode as getEditorNodeRotateMode,
  getNodeSelectionFrame as getEditorNodeSelectionFrame,
  getNodeTransformBounds as getEditorNodeTransformBounds,
  getNodeTransformFrame as getEditorNodeTransformFrame,
  getSelectionFrameKey as getEditorSelectionFrameKey,
  getSelectionPreviewDelta as getEditorSelectionPreviewDelta,
  getSelectionTransformFrame as getEditorSelectionTransformFrame,
  hitTestNodePoint as hitTestEditorNodePoint,
} from "./queries/node-queries";
import {
  cancelRasterCrop as cancelEditorRasterCrop,
  commitRasterCrop as commitEditorRasterCrop,
  getRasterCropPreviewNode as getEditorRasterCropPreviewNode,
  startRasterCrop as startEditorRasterCrop,
  updateRasterCrop as updateEditorRasterCrop,
} from "./raster/crop";
import {
  beginRasterResize as beginEditorRasterResize,
  cancelRasterResize as cancelEditorRasterResize,
  commitRasterResize as commitEditorRasterResize,
  resizeRaster as resizeEditorRaster,
  updateRasterResize as updateEditorRasterResize,
} from "./raster/resize";
import { getPreviewPresentationPlan as getEditorPreviewPresentationPlan } from "./render-tree/preview-placement";
import {
  getLayerPreviewClip as getEditorLayerPreviewClip,
  getLayerPreviewEffects as getEditorLayerPreviewEffects,
} from "./render-tree/layer-preview";
import { getRenderTree as getEditorRenderTree } from "./render-tree/render-tree";
import {
  clearSelection as clearEditorSelection,
  clearSelectionPreservingFocus as clearEditorSelectionPreservingFocus,
  deselect as deselectEditorNode,
  ensureSelected as ensureEditorSelected,
  isSelected as isEditorSelected,
  select as selectEditorNode,
  setSelectedNodes as setEditorSelectedNodes,
  toggleSelection as toggleEditorSelection,
} from "./selection/selection-actions";
import {
  getCurveNodeIdsTouchingMarquee as getEditorCurveNodeIdsTouchingMarquee,
  getNodeIdsInMarquee as getEditorNodeIdsInMarquee,
} from "./selection/marquee-select";
import {
  getSelectionBounds as getEditorSelectionBounds,
  getSelectionPreviewBounds as getEditorSelectionPreviewBounds,
} from "./selection/selection-bounds";
import { createEditorStore } from "./state/store/create-editor-store";
import {
  getRasterSurfaceBounds as getEditorRasterSurfaceBounds,
  getRasterSurfacePixelSize as getEditorRasterSurfacePixelSize,
  getRasterTargetState as getEditorRasterTargetState,
  getRasterWritableBounds as getEditorRasterWritableBounds,
} from "./tools/brush-target";
import { getSteppedBrushSize } from "./tools/brush-settings";
import { BrushTool } from "./tools/brush-tool";
import { openImage as openEditorImage } from "./document/open-image";
import { CommentTool } from "./tools/comment-tool";
import { HandTool } from "./tools/hand-tool";
import { LassoTool } from "./tools/selection/lasso-tool";
import { MagicWandTool } from "./tools/selection/magic-wand-tool";
import { MarqueeTool } from "./tools/selection/marquee-tool";
import { QuickSelectionTool } from "./tools/selection/quick-selection-tool";
import type { SelectionMode } from "./pixel-selection/mask";
import {
  getSelectionModeSetting,
  type SelectionToolSettings,
} from "./tools/selection/selection-tool-settings";
import { NodeTool } from "./tools/node-tool";
import { PenTool } from "./tools/pen-tool";
import { PointerTool } from "./tools/pointer-tool";
import { RasterStrokeRuntime } from "./tools/raster-stroke-runtime";
import { RasterCheckpoints } from "./collaboration/raster-checkpoints";
import { ShapeTool } from "./tools/shape-tool";
import { TextTool } from "./tools/text-tool";
import {
  beginMoveSelection as beginEditorMoveSelection,
  commitMoveSelection as commitEditorMoveSelection,
  moveSelectionBy as moveEditorSelectionBy,
  updateMoveSelection as updateEditorMoveSelection,
} from "./transform/move-selection";
import {
  beginResizeSelection as beginEditorResizeSelection,
  commitResizeSelection as commitEditorResizeSelection,
  resizeSelectionFromCorner as resizeEditorSelectionFromCorner,
  updateResizeSelection as updateEditorResizeSelection,
} from "./transform/resize-selection";
import {
  beginRotateSelection as beginEditorRotateSelection,
  commitRotateSelection as commitEditorRotateSelection,
  rotateSelectionBy as rotateEditorSelectionBy,
  updateRotateSelection as updateEditorRotateSelection,
} from "./transform/rotate-selection";
import {
  canFlip as canEditorFlip,
  type FlipAxis,
  flipSelection as flipEditorSelection,
} from "./transform/flip-selection";
import {
  beginSelectionDrag as beginEditorSelectionDrag,
  endSelectionDrag as endEditorSelectionDrag,
  updateSelectionDrag as updateEditorSelectionDrag,
} from "./transform/selection-drag";
import {
  beginTextPathEdit as beginEditorTextPathEdit,
  updateTextPathEdit as updateEditorTextPathEdit,
} from "./transform/text-path-edit";
import {
  cancelPendingViewportFocus as cancelEditorPendingViewportFocus,
  focusCanvasBoundsInViewport as focusEditorCanvasBoundsInViewport,
  scheduleViewportFocus as scheduleEditorViewportFocus,
  zoomIn as zoomEditorIn,
  zoomOut as zoomEditorOut,
  zoomTo as zoomEditorTo,
} from "./viewport/viewport-focus";
import {
  attachViewport as attachEditorViewport,
  detachViewport as detachEditorViewport,
  moveViewportTo as moveEditorViewportTo,
  syncViewportFromViewer as syncEditorViewportFromViewer,
} from "./viewport/viewport-move";
import {
  clickInsideSelection as clickEditorInsideSelection,
  findBoundsNodeIdAtPoint,
  findPaintedNodeIdAtPoint,
  getSelectionPressIntent as getEditorSelectionPressIntent,
} from "./selection/selection-press";
import {
  getViewportCenter as getEditorViewportCenter,
  setViewport as setEditorViewport,
} from "./viewport/viewport-queries";
import {
  beginContinuousZoom as beginEditorContinuousZoom,
  type ContinuousZoomEndReason,
  type ContinuousZoomOwner,
  type ContinuousZoomSession,
  type ContinuousZoomState,
  createContinuousZoomState,
  endContinuousZoom as endEditorContinuousZoom,
  interruptContinuousZoom as interruptEditorContinuousZoom,
  isEditingStoreChange,
  subscribeContinuousZoom as subscribeEditorContinuousZoom,
} from "./viewport/continuous-zoom";
import { zoomViewportFromWheel as zoomEditorViewportFromWheel } from "./viewport/viewport-wheel-zoom";
import {
  getClippingAction as getEditorClippingAction,
  toggleClipping as toggleEditorClipping,
} from "./masks/clipping";
import { getLayerMaskState as getEditorLayerMaskState } from "./masks/layer-mask-state";
import { getLayerThumbnail as getEditorLayerThumbnail } from "./masks/layer-thumbnails";
import {
  addMask as addEditorMask,
  canAddMask as canAddEditorMask,
  deleteMask as deleteEditorMask,
  invertMask as invertEditorMask,
  type MaskSource,
  setMask as setEditorMask,
} from "./masks/layer-mask-commands";
import { applyMask as applyEditorMask } from "./masks/mask-bake";
import type { MaskSettingsPatch } from "./masks/mask-link";
import { moveMask as moveEditorMask } from "./masks/mask-move";
import { getReachableMasks, MaskSurfaces } from "./masks/mask-surfaces";
import type { MaskPixelsListener } from "./masks/mask-surfaces";
import {
  editMask as editEditorMask,
  getMaskTarget as getEditorMaskTarget,
  getMaskView as getEditorMaskView,
  type MaskPart,
  viewMask as viewEditorMask,
} from "./masks/mask-target";
import {
  addVectorMask as addEditorVectorMask,
  deleteVectorMask as deleteEditorVectorMask,
  getVectorMaskPlan,
  setVectorMask as setEditorVectorMask,
  type VectorMaskSource,
} from "./masks/vector-mask-commands";

import type { CommentAnchor, CommentWork } from "@punchpress/punch-schema";
import { getCollaborators } from "./collaboration/collaborators";
import {
  type PointerPoint,
  setPointer as setEditorPointer,
  subscribePointer as subscribeEditorPointer,
} from "./collaboration/pointer";
import { registerCommentAnchorLifecycle } from "./comments/anchor-lifecycle";
import * as commentMutations from "./comments/comment-mutations";
import { getCommentPins } from "./comments/comment-pins";
import { registerCommentUiSync } from "./comments/comment-ui-state";
import {
  type CommentAuthor,
  type CommentThreadStatus,
  getLiveCommentThreads,
  getThreadComments,
  getThreadStatus,
} from "./comments/comment-store";

// Intentional facade: keep the public editor API and durable subsystem wiring
// here, and move behavior-heavy implementation into capability modules.
export interface Editor {
  accent: any;
  commentAnchors: { reset(): void };
  commentAuthor: CommentAuthor;
  availableFonts: any;
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  container: HTMLElement | null;
  bundledFonts: LocalFontOption[];
  projectFonts: LocalFontOption[];
  changeListeners: Set<() => void>;
  defaultFont: any;
  editingHistoryMark: any;
  fonts: any;
  geometry: any;
  getInitialLocalFontCatalog: any;
  assets: AssetManager;
  history: HistoryManager<PunchRecord>;
  dirtyCache: { isDirty: boolean; records: unknown; saved: unknown } | null;
  documentHistoryListeners: Set<() => void>;
  isWritingNodes: boolean;
  projection: NodeProjection;
  savedCheckpoint: DocumentSaveCheckpoint;
  sessionStore: any;
  hostRef: any;
  id: string;
  interactionPreviewListeners: any;
  interactionPreviewRevision: any;
  lastPasteCount: any;
  lastPasteKey: any;
  lastUsedFont: any;
  localFontCatalogPromise: any;
  nodeElements: any;
  nodeTransformElements: any;
  nodeTree: any;
  onViewportChange: any;
  pathEditingPreviewListeners: any;
  pathEditingPreviewRevision: any;
  pathEditingPreviewState: any;
  pendingViewportFocusFrame: any;
  persistLastUsedFont: any;
  placementSurfaceListeners: any;
  pointerListeners: Set<() => void>;
  pointerPoint: PointerPoint | null;
  rasterAspectRatioLocks: Map<string, boolean>;
  rasterCheckpoints: RasterCheckpoints;
  rasterResizeOperations: Map<string, symbol>;
  rasterResizeStates: Map<string, any>;
  pixelSelection: PixelSelectionManager;
  pixelSelectionHost: PixelSelectionHost | null;
  rasterStrokeRuntime: RasterStrokeRuntime;
  maskSurfaces: MaskSurfaces;
  rasterSurface: any;
  requestLocalFontCatalog: any;
  selectionBoundsCache: any;
  selectionColorPreviewState: any;
  selectionDragPreviewListeners: any;
  dirtyStateListeners: Set<() => void>;
  selectionDragPreviewRevision: any;
  selectionDragPreviewState: any;
  selectionPropertiesSnapshotCache: any;
  store: PunchStore;
  tools: any;
  unsubscribe: any;
  vectorRenderSurfaces: any;
  viewerRef: any;
  viewportFocusRequest: any;
  viewportApplyDepth: number;
  continuousZoomState: ContinuousZoomState;
  viewportGestureActive: boolean;
  viewportHeld: boolean;
  viewportPresentationListeners: any;
  viewportPresentationRevision: any;
  viewportState: any;
}

let editorCount = 0;

export class Editor {
  private readonly externalContentHandlers =
    createDefaultExternalContentHandlers();

  constructor({
    accent = UI_ACCENT,
    assets = null,
    commentAuthor = { id: "local", name: "You" },
    fontFaces = [],
    initialZoom = 1,
    pixelSelectionHost = null,
    rasterSurface = null,
  }: {
    accent?: string;
    assets?: PunchAssetStore | null;
    commentAuthor?: CommentAuthor;
    fontFaces?: readonly PunchFontFace[];
    initialZoom?: number;
    pixelSelectionHost?: PixelSelectionHost | null;
    rasterSurface?: any;
  } = {}) {
    editorCount += 1;
    this.id = `pp-editor-${editorCount}`;
    this.changeListeners = new Set();
    this.accent = accent;
    this.commentAuthor = commentAuthor;
    this.availableFonts = [];
    this.bakedVisualsByNodeId = new Map();
    this.container = null;
    this.bundledFonts = [];
    this.projectFonts = [];
    this.defaultFont = createLocalFontDescriptor(DEFAULT_LOCAL_FONT);
    this.getInitialLocalFontCatalog = null;
    this.lastUsedFont = null;
    this.nodeElements = new Map();
    this.nodeTransformElements = new Map();
    this.viewerRef = null;
    this.hostRef = null;
    this.persistLastUsedFont = null;
    this.pendingViewportFocusFrame = null;
    this.requestLocalFontCatalog = null;
    this.viewportFocusRequest = 0;
    this.store = createPunchStore();
    this.store.put([
      DocumentRecordType.create({ id: DOCUMENT_RECORD_ID }),
      PageRecordType.create({ id: DEFAULT_PAGE_ID }),
    ]);
    this.assets = new AssetManager({
      assetStore: assets,
      onResolved: () => this.syncNodesFromStore({ force: true }),
      store: this.store,
      writeWithoutHistory: (write) => this.run(write, { history: "ignore" }),
    });
    this.projection = new NodeProjection((asset) => this.assets.getSrc(asset));
    this.isWritingNodes = false;
    this.sessionStore = createEditorStore({
      initialZoom,
      resolveDefaultFont: () => this.defaultFont,
      writeNodes: (nodes) => this.writeNodes(nodes),
    });
    this.store.listen(() => {
      if (!this.isWritingNodes) {
        this.syncNodesFromStore();
      }

      this.notifyDirtyStateChanged();
    });
    this.viewportState = { ...this.getState().viewport };
    this.sessionStore.subscribe(() => this.notifyChange());
    this.continuousZoomState = createContinuousZoomState();
    // Editing during a continuous zoom ends raster reuse first.
    this.sessionStore.subscribe((state, previousState) => {
      if (
        this.continuousZoomState.active &&
        isEditingStoreChange(state, previousState)
      ) {
        this.interruptContinuousZoom("edit");
      }
    });
    this.fonts = new FontManager({
      fontFaces,
      onChange: () => this.sessionStore.getState().bumpFontRevision(),
    });
    this.geometry = new GeometryManager(this.fonts);
    this.nodeTree = new NodeTreeManager();
    this.vectorRenderSurfaces = new VectorRenderSurfaceManager();
    this.rasterSurface = rasterSurface;
    this.rasterAspectRatioLocks = new Map();
    this.rasterResizeOperations = new Map();
    this.rasterResizeStates = new Map();
    this.rasterStrokeRuntime = new RasterStrokeRuntime(this);
    this.pixelSelection = new PixelSelectionManager(this);
    this.pixelSelectionHost = pixelSelectionHost;
    this.maskSurfaces = new MaskSurfaces();
    this.rasterCheckpoints = new RasterCheckpoints(this);
    // @ts-expect-error TODO(typecheck-baseline): Map infers narrowest tool overload; union is correct at runtime
    this.tools = new Map([
      ["pointer", new PointerTool(this)],
      ["brush", new BrushTool(this, this.rasterStrokeRuntime, "paint")],
      ["eraser", new BrushTool(this, this.rasterStrokeRuntime, "erase")],
      ["node", new NodeTool(this)],
      ["hand", new HandTool(this)],
      ["marquee", new MarqueeTool(this)],
      ["lasso", new LassoTool(this)],
      ["magicWand", new MagicWandTool(this)],
      ["quickSelection", new QuickSelectionTool(this)],
      ["pen", new PenTool(this)],
      ["shape", new ShapeTool(this)],
      ["text", new TextTool(this)],
      ["comment", new CommentTool(this)],
    ]);
    this.commentAnchors = registerCommentAnchorLifecycle(this);
    registerCommentUiSync(this);
    this.editingHistoryMark = null;
    this.lastPasteCount = 0;
    this.lastPasteKey = null;
    this.unsubscribe = null;
    this.localFontCatalogPromise = null;
    this.interactionPreviewListeners = new Set();
    this.interactionPreviewRevision = 0;
    this.selectionDragPreviewListeners = new Set();
    this.dirtyStateListeners = new Set();
    this.selectionDragPreviewRevision = 0;
    this.pathEditingPreviewListeners = new Set();
    this.pathEditingPreviewRevision = 0;
    this.selectionColorPreviewState = null;
    this.placementSurfaceListeners = new Set();
    this.pointerPoint = null;
    this.pointerListeners = new Set();
    this.viewportApplyDepth = 0;
    this.viewportGestureActive = false;
    this.viewportHeld = false;
    this.viewportPresentationListeners = new Set();
    this.viewportPresentationRevision = 0;
    this.documentHistoryListeners = new Set();
    this.history = new HistoryManager<PunchRecord>({
      onChange: () => {
        for (const listener of this.documentHistoryListeners) {
          listener();
        }
        this.notifyDirtyStateChanged();
        this.maskSurfaces.retain(() =>
          getReachableMasks([
            ...Object.values(this.store.getRecords()),
            ...this.history.getRecordedRecords(),
          ])
        );
      },
      // Undo covers the drawing; comments and other lanes stay out.
      shouldRecord: (record) =>
        this.store.schema.getType(record.typeName)?.lane === MAIN_LANE,
      store: this.store,
    });
    this.savedCheckpoint = this.createDocumentSaveCheckpoint();
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handlePenDirectSelectionModifierDown =
      this.handlePenDirectSelectionModifierDown.bind(this);
    this.handlePenDirectSelectionModifierUp =
      this.handlePenDirectSelectionModifierUp.bind(this);
    this.handlePenPointTypeToggleModifierDown =
      this.handlePenPointTypeToggleModifierDown.bind(this);
    this.handlePenPointTypeToggleModifierUp =
      this.handlePenPointTypeToggleModifierUp.bind(this);
    this.handleSpaceDown = this.handleSpaceDown.bind(this);
    this.handleSpaceUp = this.handleSpaceUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.onViewportChange = null;
    this.selectionBoundsCache = null;
    this.selectionPropertiesSnapshotCache = null;
    this.selectionDragPreviewState = null;
    this.pathEditingPreviewState = null;
  }

  mount(options?: { container?: HTMLElement | null }) {
    mountEditor(this, options);
  }

  getContainer(): HTMLElement | null {
    return this.container;
  }

  focus(options?: { focusContainer?: boolean }) {
    focusEditor(this, options);
  }

  blur() {
    commitOpenOptionScrub(this);
    blurEditor(this);
  }

  /**
   * One change signal for hosts: store writes, history and save
   * transitions, viewport presentation, and default-font changes.
   */
  subscribe(listener: () => void) {
    this.changeListeners.add(listener);

    return () => {
      this.changeListeners.delete(listener);
    };
  }

  notifyChange() {
    for (const listener of this.changeListeners) {
      listener();
    }
  }

  /** The active (or given) tool's options; null for tools without any. */
  getToolOptions(toolId?: string): OptionGroup | null {
    return getEditorToolOptions(this, toolId);
  }

  /** Options for the selection; empty unless a selecting tool is active. */
  getSelectionOptions(): OptionGroup[] {
    return getEditorSelectionOptions(this);
  }

  setOption(scope: OptionScope, id: string, value: unknown) {
    setEditorOption(this, scope, id, value);
  }

  beginOptionScrub(
    scope: OptionScope = "selection",
    optionId?: string
  ): OptionScrub {
    return beginEditorOptionScrub(this, scope, optionId);
  }

  getIsFocused(): boolean {
    return this.getState().isFocused;
  }

  dispose() {
    this.rasterCheckpoints.dispose();
    disposeEditor(this);
  }

  // Room wiring turns this on: committed raster pixels publish to the room
  // at an idle checkpoint instead of only at save.
  setRasterCheckpoints(enabled: boolean, options?: { idleMs?: number }) {
    this.rasterCheckpoints.setEnabled(enabled, options);
  }

  getState() {
    return this.sessionStore.getState();
  }

  get activeTool() {
    return this.getState().activeTool;
  }

  get nextShapeKind() {
    return this.getState().nextShapeKind;
  }

  get currentTool() {
    return (
      this.pixelSelection.colorRange.samplingTool ||
      this.tools.get(this.activeTool) ||
      this.tools.get("pointer")
    );
  }

  get canRedo() {
    return this.history.canRedo;
  }

  get canUndo() {
    return this.history.canUndo;
  }

  get editingNodeId() {
    return this.getState().editingNodeId;
  }

  get penDirectSelectionModifierPressed() {
    return this.getState().penDirectSelectionModifierPressed;
  }

  get editingNode() {
    return this.getNode(this.editingNodeId);
  }

  /** Caret or selected character range inside the text being edited. */
  get editingSelection() {
    return this.getState().editingSelection;
  }

  get editingText() {
    return this.getState().editingText;
  }

  get editingFont() {
    if (!this.editingNode) {
      return null;
    }

    return this.fonts.getLoadedFont(this.editingNode.font);
  }

  get editingFontFamily() {
    if (!this.editingNode) {
      return DEFAULT_EDITABLE_FONT_FAMILY;
    }

    return this.fonts.getEditableFontFamily(this.editingNode.font);
  }

  get editingPreviewNode() {
    if (!this.editingNode) {
      return null;
    }

    if (this.editingNode.type !== "text") {
      return this.editingNode;
    }

    return {
      ...this.editingNode,
      warp: { kind: "none" },
    };
  }

  get editingPreviewGeometry() {
    if (!(this.editingPreviewNode && this.editingFont)) {
      return null;
    }

    return buildNodeCapabilityGeometry(
      this.editingPreviewNode,
      this.editingFont
    );
  }

  get editingFrame() {
    if (!this.editingPreviewNode) {
      return null;
    }

    return getNodeFrameFromGeometry(
      this.editingPreviewNode,
      this.editingPreviewGeometry,
      "selection"
    );
  }

  // Render frame of the text being edited, from its live preview geometry, so
  // the node's own shell can paint the edit in its tree slot.
  get editingRenderFrame() {
    const geometry = this.editingPreviewGeometry;

    // Without a loaded font there is no preview geometry; the shell keeps the
    // node's own frame so frame and fallback artwork stay consistent.
    if (!(this.editingPreviewNode && geometry)) {
      return null;
    }

    return getNodeFrameFromGeometry(
      this.editingPreviewNode,
      geometry,
      "render"
    );
  }

  /**
   * Caret x positions (index 0..n) for the text being edited, measured from
   * the left edge of `editingRenderFrame`.
   */
  get editingCaretStops() {
    const node = this.editingPreviewNode;
    const frame = this.editingRenderFrame;

    if (!(node?.type === "text" && this.editingFont && frame)) {
      return null;
    }

    const offset = getNodeX(node) - frame.bounds.minX;

    return getTextCaretStops(node, this.editingFont).map((stop) => {
      return stop + offset;
    });
  }

  get fontRevision() {
    return this.getState().fontRevision;
  }

  get bootstrapError() {
    return this.getState().fontCatalogError;
  }

  get bootstrapState() {
    const fontCatalogState = this.getState().fontCatalogState;

    if (fontCatalogState === "error") {
      return "error";
    }

    if (fontCatalogState === "loading") {
      return "loading";
    }

    return "ready";
  }

  get geometryById() {
    return this.geometry.getAll(this.nodes, this.fontRevision);
  }

  buildPreviewNodeGeometry(node) {
    const font = "font" in node ? this.fonts.getLoadedFont(node.font) : null;

    return buildNodeCapabilityGeometry(node, font);
  }

  get nodes() {
    return this.getState().nodes;
  }

  get hoveredNodeId() {
    return this.getState().hoveredNodeId;
  }

  get focusedGroupId() {
    return this.getState().focusedGroupId;
  }

  get pathEditingNodeId() {
    return this.getState().pathEditingNodeId;
  }

  get pathEditingPoint() {
    return this.getState().pathEditingPoint;
  }

  get pathEditingPoints() {
    return this.getState().pathEditingPoints;
  }

  get isDirty() {
    return isDocumentDirty(this);
  }

  // True while a gesture (drag, scrub, stroke) holds an open history step.
  get hasOpenHistoryStep() {
    return this.history.hasOpenMark;
  }

  get isHoveringSuppressed() {
    return this.getState().isHoveringSuppressed;
  }

  get isSelectionDragging() {
    return this.getState().isSelectionDragging;
  }

  get selectionDragPreview() {
    return this.selectionDragPreviewState;
  }

  get isSelectionRotating() {
    return this.getState().isSelectionRotating;
  }

  get isTextPathPositioning() {
    return this.getState().isTextPathPositioning;
  }

  get layerNodeIds() {
    return [...this.getChildNodeIds(ROOT_PARENT_ID)].reverse();
  }

  get activeLayer() {
    return this.getNode(this.activeLayerId);
  }

  get activeLayerId() {
    return this.getState().activeLayerId;
  }

  get selectedNode() {
    return this.getNode(this.selectedNodeId);
  }

  get selectedNodes() {
    return this.selectedNodeIds
      .map((nodeId) => this.getNode(nodeId))
      .filter(Boolean);
  }

  get selectedNodeId() {
    return this.selectedNodeIds.at(-1) || null;
  }

  get selectedNodeIds() {
    return this.getState().selectedNodeIds;
  }

  canEditNodePath(nodeId = this.selectedNodeId) {
    const targetNodeId = this.getPathEditingEntryNodeId(nodeId);
    return Boolean(this.getNodeEditCapabilities(targetNodeId)?.canEditPath);
  }

  canStartPathEditing(nodeId = this.selectedNodeId) {
    const targetNodeId = this.getPathEditingEntryNodeId(nodeId);
    return Boolean(
      this.getNodeEditCapabilities(targetNodeId)?.requiresPathEditing
    );
  }

  isPathEditing(nodeId = this.pathEditingNodeId) {
    return Boolean(nodeId && this.pathEditingNodeId === nodeId);
  }

  get zoom() {
    return this.viewportState.zoom;
  }

  // The person's pointer in world coordinates; null off the canvas.
  get pointer() {
    return this.pointerPoint;
  }

  setPointer(point: PointerPoint | null) {
    setEditorPointer(this, point);
  }

  subscribePointer(listener: () => void) {
    return subscribeEditorPointer(this, listener);
  }

  getCollaborators() {
    return getCollaborators(this);
  }

  get viewport() {
    return this.viewportState;
  }

  // A viewport interaction is an explicit hold (zoom scrub, scripted motion)
  // or a viewer gesture (wheel pan or pinch, hand drag) until it goes idle.
  // Camera changes inside one stay off the store until it ends.
  get viewportInteracting() {
    return this.viewportHeld || this.viewportGestureActive;
  }

  preloadFonts(nodes = this.nodes) {
    preloadEditorFonts(this, nodes);
  }

  preloadFontOptions(fonts) {
    preloadEditorFontOptions(this, fonts);
  }

  getFontPreviewState(font) {
    return getEditorFontPreviewState(this, font);
  }

  getFontPreviewFamily(font) {
    return getEditorFontPreviewFamily(this, font);
  }

  getFontAvailability(font) {
    return getEditorFontAvailability(this, font);
  }

  getTextFallbackPreview(node, geometry) {
    return getEditorTextFallbackPreview(this, node, geometry);
  }

  getDefaultFont() {
    return getEditorDefaultFont(this);
  }

  // Document fonts neither installed nor supplied as a host font face.
  getMissingFonts() {
    return getMissingDocumentFonts(this.nodes, this.availableFonts).filter(
      (font) => !findFontFace(this.fonts.fontFaces, font)
    );
  }

  get fontCatalogState() {
    return this.getState().fontCatalogState;
  }

  setDefaultFont(font) {
    this.defaultFont = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    this.notifyChange();
  }

  setBundledFonts(fonts: readonly (LocalFontDescriptor | LocalFontOption)[]) {
    setEditorBundledFonts(this, fonts);
  }

  setProjectFonts(fonts: readonly ProjectFontInput[]) {
    return setEditorProjectFonts(this, fonts);
  }

  setFontBytesLoader(loadFontBytes) {
    this.fonts.setFontBytesLoader(loadFontBytes);
  }

  // Host faces passed after construction (tldraw `TLFontFace`) replace the
  // current list; text redraws with them.
  setFontFaces(fontFaces: readonly PunchFontFace[]) {
    this.fonts.fontFaces = fontFaces;
    this.fonts.cache.clear();
    this.sessionStore.getState().bumpFontRevision();
  }

  setLocalFontCatalogLoaders({ getInitialCatalog, requestCatalog }) {
    this.getInitialLocalFontCatalog = getInitialCatalog || null;
    this.requestLocalFontCatalog = requestCatalog || null;
  }

  setLastUsedFontPersistence(persistLastUsedFont) {
    this.persistLastUsedFont = persistLastUsedFont || null;
  }

  async initializeLocalFonts() {
    return await initializeEditorLocalFonts(this);
  }

  async requestLocalFonts() {
    return await requestEditorLocalFonts(this);
  }

  setLastUsedFont(font) {
    setEditorLastUsedFont(this, font);
  }

  applyLocalFontCatalog(catalog) {
    applyEditorLocalFontCatalog(this, catalog);
  }

  getNode(nodeId) {
    return this.nodeTree.getNode(this.nodes, nodeId);
  }

  getChildNodeIds(parentId = ROOT_PARENT_ID) {
    return this.nodeTree.getChildNodeIds(this.nodes, parentId);
  }

  getDescendantLeafNodeIds(nodeId) {
    return this.nodeTree.getDescendantLeafNodeIds(this.nodes, nodeId);
  }

  getEffectiveSelectionNodeIds(nodeIds = this.selectedNodeIds) {
    return this.nodeTree.getEffectiveSelectionNodeIds(this.nodes, nodeIds);
  }

  // Changes whenever the node's durable art inputs in the document change:
  // the node, its subtree, or an ancestor.
  getNodeArtRevision(nodeId) {
    return this.nodeTree.getArtRevision(this.nodes, nodeId);
  }

  getSelectionTargetNodeId(nodeId) {
    return this.nodeTree.getSelectionTargetNodeId(
      this.nodes,
      nodeId,
      this.focusedGroupId
    );
  }

  getPathEditingTargetNodeId(nodeId = this.selectedNodeId) {
    const node = this.getNode(nodeId);

    if (!node) {
      return null;
    }

    if (node.type === "vector" && this.isPathEditing(node.id)) {
      return getVectorPathEditingChildId(this, node.id);
    }

    return node.id;
  }

  getPathEditingEntryNodeId(nodeId = this.selectedNodeId) {
    const node = this.getNode(nodeId);

    if (node?.type === "vector") {
      return getVectorPathEditingChildId(this, node.id) || node.id;
    }

    return this.getPathEditingTargetNodeId(nodeId);
  }

  getPathEditingVisualOwnerNodeId(nodeId = this.pathEditingNodeId) {
    if (!nodeId) {
      return null;
    }

    return this.getSelectionTargetNodeId(nodeId) || nodeId;
  }

  sharesPathEditingVisualOwner(nodeId, otherNodeId = this.pathEditingNodeId) {
    if (!(nodeId && otherNodeId)) {
      return false;
    }

    return (
      this.getPathEditingVisualOwnerNodeId(nodeId) ===
      this.getPathEditingVisualOwnerNodeId(otherNodeId)
    );
  }

  isDescendantOf(nodeId, ancestorId) {
    return this.nodeTree.isDescendantOf(this.nodes, nodeId, ancestorId);
  }

  isGroupNode(nodeId) {
    return isGroupNode(this.getNode(nodeId));
  }

  isArtboardNode(nodeId) {
    return isArtboardNode(this.getNode(nodeId));
  }

  isActiveLayer(nodeId) {
    return Boolean(nodeId && this.activeLayerId === nodeId);
  }

  isNodeEffectivelyVisible(nodeId) {
    const node = this.getNode(nodeId);
    if (!node || node.visible === false) {
      return false;
    }

    if (node.parentId === ROOT_PARENT_ID) {
      return true;
    }

    return this.isNodeEffectivelyVisible(node.parentId);
  }

  getLayerRow(nodeId) {
    return getEditorLayerRow(this, nodeId);
  }

  getNodeGeometry(nodeId) {
    return getEditorNodeGeometry(this, nodeId);
  }

  getNodeRenderGeometry(nodeId) {
    return getEditorNodeRenderGeometry(this, nodeId);
  }

  hitTestNodePoint(nodeId, point, options = {}) {
    return hitTestEditorNodePoint(this, nodeId, point, options);
  }

  getNodeRenderFrame(nodeId) {
    return getEditorNodeRenderFrame(this, nodeId);
  }

  getNodeWorldCorners(nodeId) {
    return getEditorNodeWorldCorners(this, nodeId);
  }

  getNodeWorldBounds(nodeId) {
    return getEditorNodeWorldBounds(this, nodeId);
  }

  getHoveredNodePreview() {
    return getEditorHoveredNodePreview(this);
  }

  getCanvasTransformOverlayState() {
    return getEditorCanvasTransformOverlayState(this);
  }

  getTextPathOverlayState() {
    return getEditorTextPathOverlayState(this);
  }

  getVectorPathOverlayState() {
    return getEditorVectorPathOverlayState(this);
  }

  getNodeRenderBounds(nodeId) {
    return getEditorNodeRenderBounds(this, nodeId);
  }

  getNodeHitBounds(nodeId) {
    return getEditorNodeHitBounds(this, nodeId);
  }

  getNodeEditCapabilities(nodeId) {
    return getEditorNodeEditCapabilities(this, nodeId);
  }

  getNodeResizeMode(nodeId) {
    return getEditorNodeResizeMode(this, nodeId);
  }

  isRasterAspectRatioLocked(nodeId) {
    return this.rasterAspectRatioLocks.get(nodeId) ?? true;
  }

  setRasterAspectRatioLocked(nodeId, locked) {
    if (this.getNode(nodeId)?.type !== "image") {
      return false;
    }

    this.rasterAspectRatioLocks.set(nodeId, Boolean(locked));
    this.notifyInteractionPreviewChanged();
    return true;
  }

  getRasterResizeState(nodeId) {
    return this.rasterResizeStates.get(nodeId) ?? null;
  }

  resizeRaster(nodeId, size) {
    return resizeEditorRaster(this, nodeId, size);
  }

  beginRasterResize(nodeId) {
    return beginEditorRasterResize(this, nodeId);
  }

  updateRasterResize(session, size) {
    return updateEditorRasterResize(this, session, size);
  }

  commitRasterResize(session) {
    return commitEditorRasterResize(this, session);
  }

  cancelRasterResize(nodeId = undefined) {
    cancelEditorRasterResize(this, nodeId);
  }

  getNodeRotateMode(nodeId) {
    return getEditorNodeRotateMode(this, nodeId);
  }

  getEditablePathSession(nodeId = this.pathEditingNodeId) {
    return getEditorEditablePathSession(this, nodeId);
  }

  getNodePropertySupport(nodeId) {
    return getEditorNodePropertySupport(this.getNode(nodeId));
  }

  setSelectionProperty(propertyId, value, nodeIds = this.selectedNodeIds) {
    return setEditorSelectionProperty(this, propertyId, value, nodeIds);
  }

  addFill(nodeIds = this.selectedNodeIds) {
    return addEditorFill(this, nodeIds);
  }

  addStroke(nodeIds = this.selectedNodeIds) {
    return addEditorStroke(this, nodeIds);
  }

  updateAppearanceLayer(
    slot: AppearanceSlot,
    patch: Parameters<typeof updateEditorAppearanceLayer>[2],
    nodeIds = this.selectedNodeIds
  ) {
    return updateEditorAppearanceLayer(this, slot, patch, nodeIds);
  }

  removeAppearanceLayer(slot: AppearanceSlot, nodeIds = this.selectedNodeIds) {
    return removeEditorAppearanceLayer(this, slot, nodeIds);
  }

  moveAppearanceLayer(
    slot: AppearanceSlot,
    toIndex: number,
    nodeIds = this.selectedNodeIds
  ) {
    return moveEditorAppearanceLayer(this, slot, toIndex, nodeIds);
  }

  getRenderTree() {
    return getEditorRenderTree(this);
  }

  // A render layer's effects and clip during the current transform preview:
  // carried layers keep theirs; stationary layers holding moving content
  // widen their filter ink.
  getLayerPreviewEffects(layerId: string, effects) {
    return getEditorLayerPreviewEffects(this, layerId, effects);
  }

  getLayerPreviewClip(layerId: string, clip) {
    return getEditorLayerPreviewClip(this, layerId, clip);
  }

  // The moving presentation roots of a transform preview, and the layers
  // they carry or affect; cached for a gesture's membership.
  getPreviewPresentationPlan(preview = this.selectionDragPreview) {
    return getEditorPreviewPresentationPlan(this, preview);
  }

  getPrimaryStrokeStyle(nodeIds = this.selectedNodeIds) {
    return getEditorPrimaryStrokeStyle(this, nodeIds);
  }

  setPaintKind(
    slot: AppearanceSlot,
    kind: "solid" | "linear-gradient",
    nodeIds = this.selectedNodeIds
  ) {
    return setEditorPaintKind(this, slot, kind, nodeIds);
  }

  setGradientAngle(
    slot: AppearanceSlot,
    angle: number,
    nodeIds = this.selectedNodeIds
  ) {
    return setEditorGradientAngle(this, slot, angle, nodeIds);
  }

  getGradientAngle(slot: AppearanceSlot, nodeIds = this.selectedNodeIds) {
    return getEditorAppearanceGradientAngle(this, slot, nodeIds);
  }

  canAlignStrokes(nodeIds = this.selectedNodeIds) {
    return canEditorAlignStrokes(this, nodeIds);
  }

  getSelectionAppearance(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionAppearance(this, nodeIds);
  }

  getAppearanceLayerIds(list: AppearanceList, nodeIds = this.selectedNodeIds) {
    return getEditorAppearanceLayerIds(this, list, nodeIds);
  }

  getAppearanceLayer(
    list: AppearanceList,
    layerId: string,
    nodeIds = this.selectedNodeIds
  ) {
    return getEditorAppearanceLayer(this, list, layerId, nodeIds);
  }

  setAppearance(appearance: Appearance, nodeIds = this.selectedNodeIds) {
    return setEditorAppearance(this, appearance, nodeIds);
  }

  addEffect(
    kind: Effect["kind"] = "drop-shadow",
    nodeIds = this.selectedNodeIds
  ) {
    return addEditorEffect(this, kind, nodeIds);
  }

  updateEffect(
    index: number,
    patch: Parameters<typeof updateEditorEffect>[2],
    nodeIds = this.selectedNodeIds
  ) {
    return updateEditorEffect(this, index, patch, nodeIds);
  }

  removeEffect(index: number, nodeIds = this.selectedNodeIds) {
    return removeEditorEffect(this, index, nodeIds);
  }

  moveEffect(index: number, toIndex: number, nodeIds = this.selectedNodeIds) {
    return moveEditorEffect(this, index, toIndex, nodeIds);
  }

  setEffects(effects: readonly Effect[], nodeIds = this.selectedNodeIds) {
    return setEditorEffects(this, effects, nodeIds);
  }

  getSelectionEffects(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionEffects(this, nodeIds);
  }

  getEffectIds(nodeIds = this.selectedNodeIds) {
    return getEditorEffectIds(this, nodeIds);
  }

  getEffect(effectId: string, nodeIds = this.selectedNodeIds) {
    return getEditorEffect(this, effectId, nodeIds);
  }

  setSelectionColor(selectionColorId, value, nodeIds = this.selectedNodeIds) {
    return setEditorSelectionColor(this, selectionColorId, value, nodeIds);
  }

  beginSelectionColorChange(selectionColorId, nodeIds = this.selectedNodeIds) {
    return beginEditorSelectionColorChange(this, selectionColorId, nodeIds);
  }

  updateSelectionColorChange(session, value) {
    return updateEditorSelectionColorChange(this, session, value);
  }

  commitSelectionColorChange(session, value) {
    this.selectionColorPreviewState = null;
    this.notifyInteractionPreviewChanged();

    return commitEditorSelectionColorChange(this, session, value);
  }

  cancelSelectionColorChange() {
    cancelEditorSelectionColorChange(this);
  }

  get selectionColorPreview() {
    return this.selectionColorPreviewState;
  }

  getSelectionColorPreviewValue(nodeId, propertyId, currentValue) {
    return getEditorSelectionColorPreviewValue(
      this,
      nodeId,
      propertyId,
      currentValue
    );
  }

  isSelectionColorPreviewAffectingNode(nodeId) {
    return isEditorSelectionColorPreviewAffectingNode(this, nodeId);
  }

  getSelectionColorPreviewForNode(nodeId) {
    return getEditorSelectionColorPreviewForNode(this, nodeId);
  }

  // The node as rendering should paint it right now: durable state with any
  // live selection-color preview applied.
  getPaintNode(nodeId) {
    return getEditorSelectionColorPreviewNode(this, this.getNode(nodeId));
  }

  getSelectionBooleanOperations(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionBooleanOperations(this, nodeIds);
  }

  canApplyBooleanOperation(operation, nodeIds = this.selectedNodeIds) {
    return canEditorApplyBooleanOperation(this, operation, nodeIds);
  }

  canMakeCompoundPath(nodeIds = this.selectedNodeIds) {
    return canEditorMakeCompoundPath(this, nodeIds);
  }

  canReleaseCompoundPath(nodeIds = this.selectedNodeIds) {
    return canEditorReleaseCompoundPath(this, nodeIds);
  }

  makeCompoundPath(nodeIds = this.selectedNodeIds) {
    return makeEditorCompoundPath(this, nodeIds);
  }

  releaseCompoundPath(nodeIds = this.selectedNodeIds) {
    return releaseEditorCompoundPath(this, nodeIds);
  }

  canConvertShapeToPath(nodeId = this.selectedNodeId) {
    return canEditorConvertShapeToPath(this, nodeId);
  }

  convertShapeToPath(nodeId = this.selectedNodeId) {
    return convertEditorShapeToPath(this, nodeId);
  }

  setVectorPathComposition(nodeId, pathComposition) {
    return setEditorVectorPathComposition(this, nodeId, pathComposition);
  }

  canMergeCurves(nodeIds = this.selectedNodeIds) {
    return canEditorMergeCurves(this, nodeIds);
  }

  hasMixedCurveStyles(nodeIds = this.selectedNodeIds) {
    return editorHasMixedCurveStyles(this, nodeIds);
  }

  mergeCurves(nodeIds = this.selectedNodeIds) {
    return mergeEditorCurves(this, nodeIds);
  }

  canSeparateCurves(nodeIds = this.selectedNodeIds) {
    return canEditorSeparateCurves(this, nodeIds);
  }

  separateCurves(nodeIds = this.selectedNodeIds) {
    return separateEditorCurves(this, nodeIds);
  }

  canJoinCurves(nodeIds = this.selectedNodeIds) {
    return canEditorJoinCurves(this, nodeIds);
  }

  joinCurves(nodeIds = this.selectedNodeIds) {
    return joinEditorCurves(this, nodeIds);
  }

  uniteSelection(nodeIds = this.selectedNodeIds) {
    return applyEditorBooleanOperation(this, "unite", nodeIds);
  }

  subtractSelection(nodeIds = this.selectedNodeIds) {
    return applyEditorBooleanOperation(this, "subtract", nodeIds);
  }

  intersectSelection(nodeIds = this.selectedNodeIds) {
    return applyEditorBooleanOperation(this, "intersect", nodeIds);
  }

  excludeSelection(nodeIds = this.selectedNodeIds) {
    return applyEditorBooleanOperation(this, "exclude", nodeIds);
  }

  getNodeSelectionFrame(nodeId) {
    return getEditorNodeSelectionFrame(this, nodeId);
  }

  getNodeTransformFrame(nodeId) {
    return getEditorNodeTransformFrame(this, nodeId);
  }

  getNodeTransformBounds(nodeId) {
    return getEditorNodeTransformBounds(this, nodeId);
  }

  getNodeFrame(nodeId) {
    return getEditorNodeFrame(this, nodeId);
  }

  getSelectionTransformFrame(nodeIds = this.selectedNodeIds, options) {
    return getEditorSelectionTransformFrame(this, nodeIds, options);
  }

  getSelectionPreviewDelta(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionPreviewDelta(this, nodeIds);
  }

  getInteractionPreviewRevision() {
    return this.interactionPreviewRevision;
  }

  getSelectionDragPreviewRevision() {
    return this.selectionDragPreviewRevision;
  }

  getPathEditingPreviewRevision() {
    return this.pathEditingPreviewRevision;
  }

  getPenPreviewState() {
    return this.tools.get("pen")?.getPreviewState?.() || null;
  }

  getPenHoverState() {
    return this.tools.get("pen")?.getHoverState?.() || null;
  }

  getBrushToolSettings(toolId = this.activeTool) {
    if (!(toolId === "brush" || toolId === "eraser")) {
      return null;
    }

    return this.tools.get(toolId)?.getSettings?.() || null;
  }

  /** Document point a Ctrl+Option brush-resize drag is centered on. */
  get brushResizeAnchor() {
    return this.getState().brushResizeAnchor;
  }

  /** Alignment lines shown while a move or resize is snapped. */
  get snapGuides() {
    return this.getState().snapGuides;
  }

  /** Whether drags and handle resizes snap to nearby edges and centers. */
  get snappingEnabled() {
    return this.getState().snappingEnabled;
  }

  setSnapping(enabled: boolean) {
    this.getState().setSnappingEnabled(enabled);
  }

  toggleSnapping() {
    this.setSnapping(!this.snappingEnabled);
  }

  setSnapGuides(guides) {
    if (guides.length === 0 && this.snapGuides.length === 0) {
      return;
    }

    this.getState().setSnapGuides(guides);
  }

  getBrushToolPresetId(toolId = this.activeTool) {
    if (!(toolId === "brush" || toolId === "eraser")) {
      return null;
    }

    const state = this.getState();

    return toolId === "eraser" ? state.eraserPresetId : state.brushPresetId;
  }

  getRasterTargetState(input) {
    return getEditorRasterTargetState(this, input);
  }

  /** True when a Brush or Eraser press at `point` would paint something. */
  canPaintAt(point, tool = this.activeTool) {
    return this.pixelSelection.isQuickMask
      ? Boolean(this.pixelSelection.getGesturePlane(point))
      : this.getRasterTargetState({ point, tool }).enabled;
  }

  getRasterWritableBounds(nodeId) {
    return getEditorRasterWritableBounds(this, this.getNode(nodeId));
  }

  getRasterSurfaceBounds(nodeId) {
    return getEditorRasterSurfaceBounds(this, this.getNode(nodeId));
  }

  getRasterSurfacePixelSize(nodeId) {
    return getEditorRasterSurfacePixelSize(this, this.getNode(nodeId));
  }

  get selectionToolSettings(): SelectionToolSettings {
    return this.getState().selectionToolSettings;
  }

  setSelectionToolSettings(patch: Partial<SelectionToolSettings>) {
    this.getState().setSelectionToolSettings(patch);
  }

  /** The active selection tool's options-bar mode (no modifier held). */
  get selectionMode() {
    return this.selectionToolSettings[
      getSelectionModeSetting(this.activeTool).key
    ];
  }

  /** The modes the active selection tool's options bar offers. */
  get selectionModes() {
    return getSelectionModeSetting(this.activeTool).modes;
  }

  setSelectionMode(mode: SelectionMode) {
    this.setSelectionToolSettings({
      [getSelectionModeSetting(this.activeTool).key]: mode,
    });
  }

  get rasterCropSession() {
    return this.getState().rasterCropSession;
  }

  startCrop(nodeId = this.selectedNodeId) {
    return startEditorRasterCrop(this, nodeId);
  }

  updateCrop(rect) {
    return updateEditorRasterCrop(this, rect);
  }

  commitCrop() {
    return commitEditorRasterCrop(this);
  }

  cancelCrop() {
    return cancelEditorRasterCrop(this);
  }

  getRasterCropPreviewNode() {
    return getEditorRasterCropPreviewNode(this);
  }

  setBrushSettings(patch, toolId) {
    this.getState().setBrushSettings(patch, toolId);
  }

  stepBrushSize(direction: 1 | -1, toolId = this.activeTool) {
    const settings = this.getBrushToolSettings(toolId);

    if (settings) {
      this.setBrushSettings(
        { size: getSteppedBrushSize(settings.size, direction) },
        toolId
      );
    }
  }

  selectBrushPreset(presetId, toolId) {
    this.getState().selectBrushPreset(presetId, toolId);
  }

  cancelRasterStroke() {
    this.rasterStrokeRuntime.cancelActiveStroke();
  }

  addMask(from: MaskSource, nodeId = this.activeLayerId) {
    return addEditorMask(this, from, nodeId);
  }

  canAddMask(from: MaskSource, nodeId = this.activeLayerId) {
    return canAddEditorMask(this, from, nodeId);
  }

  deleteMask(nodeId = this.activeLayerId) {
    return deleteEditorMask(this, nodeId);
  }

  applyMask(nodeId = this.activeLayerId) {
    return applyEditorMask(this, nodeId);
  }

  setMask(patch: MaskSettingsPatch, nodeId = this.activeLayerId) {
    return setEditorMask(this, patch, nodeId);
  }

  invertMask(nodeId = this.activeLayerId) {
    return invertEditorMask(this, nodeId);
  }

  addVectorMask(from: VectorMaskSource, nodeId?: string) {
    return addEditorVectorMask(this, from, nodeId);
  }

  canAddVectorMask(from: VectorMaskSource, nodeId?: string) {
    return getVectorMaskPlan(this, from, nodeId) !== null;
  }

  deleteVectorMask(nodeId = this.activeLayerId) {
    return deleteEditorVectorMask(this, nodeId);
  }

  setVectorMask(
    patch: MaskSettingsPatch & { invert?: boolean },
    nodeId = this.activeLayerId
  ) {
    return setEditorVectorMask(this, patch, nodeId);
  }

  toggleClipping(nodeIds = this.selectedNodeIds) {
    return toggleEditorClipping(this, nodeIds);
  }

  getClippingAction(nodeIds = this.selectedNodeIds) {
    return getEditorClippingAction(this, nodeIds);
  }

  // Moves a layer's unlinked mask without the layer.
  moveMask(delta: { x: number; y: number }, nodeId = this.activeLayerId) {
    return moveEditorMask(this, delta, nodeId);
  }

  editMask(part: MaskPart, nodeId = this.activeLayerId) {
    return editEditorMask(this, part, nodeId);
  }

  viewMask(nodeId: string | null) {
    return viewEditorMask(this, nodeId);
  }

  getMaskTarget() {
    return getEditorMaskTarget(this);
  }

  getMaskView() {
    return getEditorMaskView(this);
  }

  // Live layer-mask pixels (one byte per mask unit over `bounds`, mask
  // space), including an open stroke. Null until the mask has pixels.
  getMaskPixels(nodeId: string) {
    return this.maskSurfaces.get(nodeId, this.getNode(nodeId)?.mask);
  }

  subscribeMaskPixels(listener: MaskPixelsListener) {
    return this.maskSurfaces.subscribe(listener);
  }

  // A maskable layer's masks, clip role, and edit target, for the layers
  // panel and properties; null for layers that take no masks.
  getLayerMaskState(nodeId: string) {
    return getEditorLayerMaskState(this, nodeId);
  }

  getLayerThumbnail(nodeId: string, part: MaskPart = "content") {
    return getEditorLayerThumbnail(this, nodeId, part);
  }

  getSelectionFrameKey(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionFrameKey(this, nodeIds);
  }

  getNodeIdsInMarquee(marquee) {
    return getEditorNodeIdsInMarquee(this, marquee);
  }

  getCurveNodeIdsTouchingMarquee(marquee) {
    return getEditorCurveNodeIdsTouchingMarquee(this, marquee);
  }

  getSelectionBounds(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionBounds(this, nodeIds);
  }

  /** Selection bounds as drawn mid-gesture: move and resize previews. */
  getSelectionPreviewBounds(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionPreviewBounds(this, nodeIds);
  }

  getSelectionProperties(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionProperties(this, nodeIds);
  }

  getSelectionPropertiesKey(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionPropertiesKey(this, nodeIds);
  }

  getSelectionPropertiesSnapshot(nodeIds = this.selectedNodeIds) {
    return getEditorCachedSelectionPropertiesSnapshot(this, nodeIds);
  }

  getSelectionInspection(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionInspection(this, nodeIds);
  }

  getSelectionProperty(propertyId: string, nodeIds = this.selectedNodeIds) {
    return getEditorSelectionProperty(this, propertyId, nodeIds);
  }

  getSelectionColors(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionColorList(this, nodeIds);
  }

  getDebugDump() {
    return getEditorDebugDump(this);
  }

  addArtboardNode(point) {
    return addEditorArtboardNode(this, point);
  }

  addTextNode(point) {
    return addEditorTextNode(this, point);
  }

  addShapeNode(point, shape) {
    addEditorShapeNode(this, point, shape);
  }

  addVectorNode(point) {
    addEditorVectorNode(this, point);
  }

  addEmptyLayer() {
    return addEditorEmptyLayer(this);
  }

  insertNodes(nodes, options?: { at?: { x: number; y: number } | null }) {
    insertEditorNodes(this, nodes, options);
  }

  cancelEditing() {
    cancelEditorEditing(this);
  }

  clearSelection() {
    this.commitCrop();
    clearEditorSelection(this);
  }

  clearSelectionPreservingFocus() {
    this.commitCrop();
    clearEditorSelectionPreservingFocus(this);
  }

  commitEditing() {
    commitEditorEditing(this);
  }

  copySelection() {
    return copyEditorSelection(this);
  }

  deleteSelected() {
    for (const nodeId of this.selectedNodeIds) {
      this.cancelRasterResize(nodeId);
    }
    deleteEditorSelected(this);
  }

  deleteVectorPoint(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return false;
    }

    return deleteEditorVectorPoint(this, nodeId, point);
  }

  deletePathPoint(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return false;
    }

    return deleteEditorPathPoint(this, nodeId, point);
  }

  deletePathPoints(
    nodeId = this.pathEditingNodeId,
    points = this.pathEditingPoints
  ) {
    if (!(nodeId && points?.length > 0)) {
      return false;
    }

    return deleteEditorPathPoints(this, nodeId, points);
  }

  deleteNode(nodeId) {
    this.cancelRasterResize(nodeId);
    deleteEditorNode(this, nodeId);
  }

  dispatchCanvasPointerDown(info) {
    if (this.pixelSelection.transform.session) {
      return this.pixelSelection.transform.onPointerDown(info);
    }
    return this.currentTool.onCanvasPointerDown(info);
  }

  dispatchCanvasPointerLeave(info) {
    return this.currentTool.onCanvasPointerLeave(info);
  }

  dispatchCanvasPointerMove(info) {
    return this.currentTool.onCanvasPointerMove(info);
  }

  dispatchNodePointerDown(info) {
    if (this.pixelSelection.transform.session) {
      return this.pixelSelection.transform.onPointerDown(info);
    }
    return this.currentTool.onNodePointerDown(info);
  }

  duplicate(nodeId) {
    duplicateEditorNodes(this, nodeId);
  }

  groupSelected() {
    groupEditorSelected(this);
  }

  async exportDocument() {
    return await exportEditorDocument(this);
  }

  async saveDocumentSvgAsync() {
    return await saveEditorDocumentSvgAsync(this);
  }

  async buildFolderWorkspaceAsync() {
    return await buildEditorFolderWorkspaceAsync(this);
  }

  async buildFrameExportBundleAsync(
    frameIds: readonly string[],
    options?: { includeSvg?: boolean }
  ) {
    return await buildEditorFrameExportBundleAsync(this, frameIds, options);
  }

  async createShadowRecoverySnapshotAsync() {
    return await createEditorShadowRecoverySnapshotAsync(this);
  }

  async exportSelectedArtboardSvg(
    nodeId = this.selectedNodeId,
    options: { metadata?: boolean; background?: string | null } = {}
  ) {
    return await exportEditorSelectedArtboardSvg(this, nodeId, options);
  }

  finalizeEditing() {
    finalizeEditorEditing(this);
  }

  handleEditingShortcutKeyDown(event, key) {
    return handleEditorEditingShortcutKeyDown(this, event, key);
  }

  handleCanvasShortcutKeyDown(event, key) {
    return handleEditorCanvasShortcutKeyDown(this, event, key);
  }

  handleKeyDown(event) {
    handleEditorKeyDown(this, event);
  }

  handlePenDirectSelectionModifierDown(event) {
    handleEditorPenDirectSelectionModifierDown(this, event);
  }

  handlePenDirectSelectionModifierUp(event) {
    handleEditorPenDirectSelectionModifierUp(this, event);
  }

  handlePenPointTypeToggleModifierDown(event) {
    handleEditorPenPointTypeToggleModifierDown(this, event);
  }

  handlePenPointTypeToggleModifierUp(event) {
    handleEditorPenPointTypeToggleModifierUp(this, event);
  }

  handleBlur() {
    handleEditorBlur(this);
  }

  get penPointTypeToggleModifierPressed() {
    return this.getState().penPointTypeToggleModifierPressed;
  }

  select(nodeId) {
    if (
      this.rasterCropSession &&
      (this.selectedNodeIds.length !== 1 || this.selectedNodeId !== nodeId)
    ) {
      this.commitCrop();
    }
    selectEditorNode(this, nodeId);
  }

  setSelectedNodes(nodeIds) {
    if (
      this.rasterCropSession &&
      (nodeIds.length !== 1 || nodeIds[0] !== this.selectedNodeId)
    ) {
      this.commitCrop();
    }
    setEditorSelectedNodes(this, nodeIds);
  }

  getSelectionPressIntent(point) {
    return getEditorSelectionPressIntent(this, point);
  }

  clickInsideSelection(point, options) {
    return clickEditorInsideSelection(this, point, options);
  }

  // The topmost layer whose bounds hold the point, for hits that miss all
  // artwork.
  getBoundsNodeIdAtPoint(point) {
    return findBoundsNodeIdAtPoint(this, point);
  }

  // The layer a press hits, as the pointer tool sees it before resolving
  // groups: topmost painted artwork, else the topmost layer whose bounds
  // hold the point.
  getNodeIdAtPoint(point) {
    return (
      findPaintedNodeIdAtPoint(this, point) ||
      findBoundsNodeIdAtPoint(this, point)
    );
  }

  toggleSelection(nodeId) {
    if (this.rasterCropSession) {
      this.commitCrop();
    }
    toggleEditorSelection(this, nodeId);
  }

  ungroup(nodeId) {
    ungroupEditorNodes(this, nodeId);
  }

  deselect(nodeId) {
    if (this.rasterCropSession) {
      this.commitCrop();
    }
    deselectEditorNode(this, nodeId);
  }

  setHoveredNode(nodeId) {
    return measurePerf(PERF_SPANS.hoverNodeSet, () => {
      this.getState().setHoveredNodeId(nodeId);
    });
  }

  setFocusedGroup(nodeId) {
    this.getState().setFocusedGroupId(nodeId);
  }

  exitGroupFocus() {
    if (!this.focusedGroupId) {
      return;
    }

    const currentFocusedGroupId = this.focusedGroupId;
    const focusedGroup = this.getNode(currentFocusedGroupId);
    const nextFocusedGroupId =
      focusedGroup?.parentId && focusedGroup.parentId !== ROOT_PARENT_ID
        ? focusedGroup.parentId
        : null;

    this.getState().setFocusedGroupId(nextFocusedGroupId);
    this.getState().selectNode(currentFocusedGroupId);
  }

  setHoveringSuppressed(isHoveringSuppressed) {
    this.getState().setHoveringSuppressed(isHoveringSuppressed);
  }

  setSelectionDragging(isSelectionDragging) {
    this.getState().setSelectionDragging(isSelectionDragging);
  }

  setSelectionDragPreview(selectionDragPreview) {
    if (selectionDragPreview) {
      this.interruptContinuousZoom("edit");
    }

    const previousPreview = this.selectionDragPreviewState;
    this.selectionDragPreviewState = selectionDragPreview || null;
    this.notifySelectionDragPreviewChanged();

    if (
      shouldNotifyInteractionPreviewForSelectionDragPreview(
        previousPreview,
        selectionDragPreview
      )
    ) {
      this.notifyInteractionPreviewChanged();
    }
  }

  getPathEditingPreview(nodeId = this.pathEditingNodeId) {
    return getEditorPathEditingPreview(this, nodeId);
  }

  getPathEditingPreviewContours(nodeId = this.pathEditingNodeId) {
    return getEditorPathEditingPreviewContours(this, nodeId);
  }

  setPathEditingPreview(nodeId, contours, options) {
    return setEditorPathEditingPreview(this, nodeId, contours, options);
  }

  clearPathEditingPreview(nodeId = this.pathEditingNodeId) {
    return clearEditorPathEditingPreview(this, nodeId);
  }

  commitPathEditingPreview(nodeId = this.pathEditingNodeId) {
    return commitEditorPathEditingPreview(this, nodeId);
  }

  // Holds the viewport interaction open; releasing it settles everything,
  // including an active gesture.
  setViewportInteracting(isViewportInteracting) {
    const wasInteracting = this.viewportInteracting;

    this.viewportHeld = isViewportInteracting;

    if (!isViewportInteracting) {
      this.viewportGestureActive = false;
    }

    this.syncViewportInteraction(wasInteracting);
  }

  // Gesture idle never ends an explicit hold.
  setViewportGestureActive(isGestureActive) {
    const wasInteracting = this.viewportInteracting;

    this.viewportGestureActive = isGestureActive;
    this.syncViewportInteraction(wasInteracting);
  }

  syncViewportInteraction(wasInteracting) {
    const isInteracting = this.viewportInteracting;

    if (wasInteracting === isInteracting) {
      return;
    }

    const storeViewport = this.getState().viewport;
    const viewport = this.viewportState;

    if (
      !isInteracting &&
      (storeViewport.x !== viewport.x ||
        storeViewport.y !== viewport.y ||
        storeViewport.zoom !== viewport.zoom)
    ) {
      this.getState().setViewport(viewport);
    }

    this.notifyInteractionPreviewChanged();
  }

  isApplyingViewport() {
    return this.viewportApplyDepth > 0;
  }

  attachViewport(refs) {
    attachEditorViewport(this, refs);
  }

  detachViewport(viewer) {
    if (this.viewerRef === viewer) {
      this.interruptContinuousZoom("unmount");
    }

    detachEditorViewport(this, viewer);
  }

  syncViewportFromViewer() {
    return syncEditorViewportFromViewer(this);
  }

  notifyViewportPresentationChanged() {
    this.viewportPresentationRevision += 1;

    for (const listener of this.viewportPresentationListeners) {
      listener();
    }
    this.notifyChange();
  }

  getViewportPresentationRevision() {
    return this.viewportPresentationRevision;
  }

  subscribeViewportPresentation(listener) {
    this.viewportPresentationListeners.add(listener);

    return () => {
      this.viewportPresentationListeners.delete(listener);
    };
  }

  notifyInteractionPreviewChanged() {
    measurePerf(PERF_SPANS.interactionPreviewNotify, () => {
      this.interactionPreviewRevision += 1;

      for (const listener of this.interactionPreviewListeners) {
        listener();
      }
    });
  }

  setSelectionRotating(isSelectionRotating) {
    this.getState().setSelectionRotating(isSelectionRotating);
  }

  subscribeInteractionPreview(listener) {
    this.interactionPreviewListeners.add(listener);

    return () => {
      this.interactionPreviewListeners.delete(listener);
    };
  }

  notifySelectionDragPreviewChanged() {
    measurePerf(PERF_SPANS.selectionDragPreviewNotify, () => {
      this.selectionDragPreviewRevision += 1;

      for (const listener of this.selectionDragPreviewListeners) {
        listener();
      }
    });
  }

  // Fires after document edits and history or save transitions; read
  // `isDirty` in the listener.
  subscribeDirtyState(listener) {
    const unsubscribeStore = this.sessionStore.subscribe(listener);
    this.dirtyStateListeners.add(listener);

    return () => {
      unsubscribeStore();
      this.dirtyStateListeners.delete(listener);
    };
  }

  // Fires only when saved document records or history effects change
  // (excludes hover, selection, tool, and viewport session updates).
  subscribeDocumentChange(listener: () => void) {
    const unsubscribeStore = this.store.listen(listener, {
      scope: "document",
    });
    this.documentHistoryListeners.add(listener);

    return () => {
      unsubscribeStore();
      this.documentHistoryListeners.delete(listener);
    };
  }

  subscribeSelectionDragPreview(listener) {
    this.selectionDragPreviewListeners.add(listener);

    return () => {
      this.selectionDragPreviewListeners.delete(listener);
    };
  }

  notifyPathEditingPreviewChanged() {
    notifyEditorPathEditingPreviewChanged(this);
  }

  subscribePathEditingPreview(listener) {
    return subscribeEditorPathEditingPreview(this, listener);
  }

  notifyPlacementSurfaceApplied() {
    for (const listener of this.placementSurfaceListeners) {
      listener();
    }
  }

  subscribePlacementSurface(listener) {
    this.placementSurfaceListeners.add(listener);

    return () => {
      this.placementSurfaceListeners.delete(listener);
    };
  }

  setTextPathPositioning(isTextPathPositioning) {
    this.getState().setTextPathPositioning(isTextPathPositioning);
  }

  beginSelectionDragInteraction() {
    beginEditorSelectionDragInteraction(this);
  }

  endSelectionDragInteraction() {
    endEditorSelectionDragInteraction(this);
  }

  beginSelectionRotationInteraction() {
    beginEditorSelectionRotationInteraction(this);
  }

  endSelectionRotationInteraction() {
    endEditorSelectionRotationInteraction(this);
  }

  beginTextPathPositioningInteraction() {
    beginEditorTextPathPositioningInteraction(this);
  }

  endTextPathPositioningInteraction() {
    endEditorTextPathPositioningInteraction(this);
  }

  ensureSelected(nodeId) {
    ensureEditorSelected(this, nodeId);
  }

  setActiveTool(toolId) {
    if (this.rasterCropSession && toolId !== this.activeTool) {
      this.commitCrop();
    }
    if (toolId === "hand" && toolId !== this.activeTool) {
      this.setViewportInteracting(false);
    }
    setEditorActiveTool(this, toolId);
  }

  setNextShapeKind(shape) {
    this.getState().setNextShapeKind(shape);
  }

  setPathEditingNodeId(nodeId) {
    this.getState().setPathEditingNodeId(nodeId);
  }

  ensurePathEditingTargetForPointSelection() {
    if (this.pathEditingNodeId) {
      return;
    }

    const targetNodeId = this.getPathEditingEntryNodeId(this.selectedNodeId);

    if (!(targetNodeId && this.canEditNodePath(targetNodeId))) {
      return;
    }

    this.getState().setPathEditingNodeId(targetNodeId);
  }

  setPathEditingPoint(point) {
    if (point) {
      this.ensurePathEditingTargetForPointSelection();
    }

    this.getState().setPathEditingPoint(point);
  }

  setPathEditingPoints(points, primaryPoint = null) {
    if ((points?.length || 0) > 0) {
      this.ensurePathEditingTargetForPointSelection();
    }

    this.getState().setPathEditingPoints(points, primaryPoint);
  }

  clearPathEditingSelection() {
    this.ensurePathEditingTargetForPointSelection();
    this.getState().setPathEditingPoints([]);
  }

  getVectorPointType(nodeId, point = this.pathEditingPoint) {
    return getEditorVectorPointType(this, nodeId, point);
  }

  getPathPointType(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return null;
    }

    return getEditorPathPointType(this, nodeId, point);
  }

  canRoundPathPoint(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return false;
    }

    return canEditorRoundPathPoint(this, nodeId, point);
  }

  getPathPointCornerRadius(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return 0;
    }

    return getEditorPathPointCornerRadius(this, nodeId, point);
  }

  getPathPointCornerControl(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!(nodeId && point)) {
      return null;
    }

    return getEditorPathPointCornerControl(this, nodeId, point);
  }

  getPathCornerRadiusSummary(nodeId = this.pathEditingNodeId) {
    if (!nodeId) {
      return null;
    }

    return getEditorPathCornerRadiusSummary(this, nodeId);
  }

  getPathCornerRadiusStableMax(nodeId = this.pathEditingNodeId) {
    if (!nodeId) {
      return 0;
    }

    return getEditorPathCornerRadiusStableMax(this, nodeId);
  }

  getPathEditingInspectorState(nodeId = this.selectedNodeId) {
    return getEditorPathEditingInspectorState(
      this,
      this.getPathEditingTargetNodeId(nodeId)
    );
  }

  setVectorPointType(
    pointType,
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!nodeId) {
      return false;
    }

    if (point) {
      return setEditorVectorPointType(this, nodeId, point, pointType);
    }

    if (this.pathEditingPoints.length === 0) {
      return false;
    }

    return setEditorVectorPointTypes(
      this,
      nodeId,
      this.pathEditingPoints,
      pointType
    );
  }

  setPathPointType(
    pointType,
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!nodeId) {
      return false;
    }

    if (point) {
      return setEditorPathPointType(this, nodeId, point, pointType);
    }

    if (this.pathEditingPoints.length === 0) {
      return false;
    }

    return setEditorPathPointTypes(
      this,
      nodeId,
      this.pathEditingPoints,
      pointType
    );
  }

  setPathPointCornerRadius(
    cornerRadius,
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint,
    sourceNode = null
  ) {
    if (!(nodeId && point)) {
      return false;
    }

    return setEditorPathPointCornerRadius(
      this,
      nodeId,
      point,
      cornerRadius,
      sourceNode
    );
  }

  setPathCornerRadius(
    cornerRadius,
    nodeId = this.pathEditingNodeId,
    sourceNode = null
  ) {
    if (!nodeId) {
      return false;
    }

    return setEditorPathCornerRadius(this, nodeId, cornerRadius, sourceNode);
  }

  canSplitPath(nodeId = this.pathEditingNodeId, point = this.pathEditingPoint) {
    if (!(nodeId && point)) {
      return false;
    }

    return canEditorSplitVectorPath(this.getNode(nodeId), point);
  }

  splitPath(nodeId = this.pathEditingNodeId, point = this.pathEditingPoint) {
    if (!(nodeId && point)) {
      return false;
    }

    return splitEditorVectorPath(this, nodeId, point);
  }

  canJoinPathEndpoints(
    nodeId = this.pathEditingNodeId,
    points = this.pathEditingPoints
  ) {
    if (!(nodeId && points?.length > 0)) {
      return false;
    }

    return canEditorJoinVectorPathEndpoints(this.getNode(nodeId), points);
  }

  joinPathEndpoints(
    nodeId = this.pathEditingNodeId,
    points = this.pathEditingPoints
  ) {
    if (!(nodeId && points?.length > 0)) {
      return false;
    }

    return joinEditorVectorPathEndpoints(this, nodeId, points);
  }

  canClosePathContour(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!nodeId) {
      return false;
    }

    return canEditorCloseVectorPathContour(this.getNode(nodeId), point);
  }

  closePathContour(
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint
  ) {
    if (!nodeId) {
      return false;
    }

    return closeEditorVectorPathContour(this, nodeId, point);
  }

  insertVectorPoint(target, nodeId = this.pathEditingNodeId) {
    if (!nodeId) {
      return false;
    }

    return insertEditorVectorPoint(this, nodeId, target);
  }

  insertPathPoint(target, nodeId = this.pathEditingNodeId) {
    if (!nodeId) {
      return false;
    }

    return insertEditorPathPoint(this, nodeId, target);
  }

  moveSelectedPathPointsBy(delta, nodeId = this.pathEditingNodeId) {
    if (!(nodeId && delta)) {
      return false;
    }

    return moveEditorSelectedPathPointsBy(this, nodeId, delta);
  }

  setEditingText(value) {
    setEditorEditingText(this, value);
  }

  setEditingSelection(range: { end: number; start: number }) {
    this.getState().setEditingSelection(range);
  }

  kern(amount: number) {
    return kernEditingCharacters(this, amount);
  }

  shiftBaseline(amount: number) {
    return shiftEditingBaseline(this, amount);
  }

  getCharacterStyle(key: "baselineShift" | "kerning") {
    return getEditorCharacterStyle(this, key);
  }

  setCharacterStyle(key: "baselineShift" | "kerning", value: number) {
    return setEditorCharacterStyle(this, key, value);
  }

  handleTextEditingKeyDown(event) {
    return handleCharacterAdjustmentKeyDown(this, event);
  }

  setSelectedText(text) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, { text });
    return this.selectedNodeId;
  }

  setSelectedFont(font) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, {
      font: createLocalFontDescriptor(font),
    });
    return this.selectedNodeId;
  }

  setNodeOrder(nodeIds, parentId) {
    setEditorNodeOrder(this, nodeIds, parentId);
  }

  moveNodeToParent(nodeId, parentId, beforeNodeId) {
    moveEditorNodeToParent(this, nodeId, parentId, beforeNodeId);
  }

  renameGroup(nodeId, name) {
    renameEditorGroup(this, nodeId, name);
  }

  setViewportZoom(zoom) {
    this.setViewport({ zoom });
  }

  setViewport(viewport) {
    return setEditorViewport(this, viewport);
  }

  startPathEditing(nodeId = this.selectedNodeId) {
    return startEditorPathEditing(this, this.getPathEditingEntryNodeId(nodeId));
  }

  stopPathEditing() {
    return stopEditorPathEditing(this);
  }

  togglePathEditing(nodeId = this.selectedNodeId) {
    const targetNodeId = this.getPathEditingEntryNodeId(nodeId);

    if (this.isPathEditing(targetNodeId)) {
      return this.stopPathEditing();
    }

    return this.startPathEditing(targetNodeId);
  }

  moveSelectionBy(options) {
    return moveEditorSelectionBy(this, options);
  }

  resizeSelectionFromCorner(options) {
    return resizeEditorSelectionFromCorner(this, options);
  }

  rotateSelectionBy(options) {
    return rotateEditorSelectionBy(this, options);
  }

  /** Mirrors the selection (or `nodeIds`) across its center. */
  flip(axis: FlipAxis, nodeIds?: string[]) {
    return flipEditorSelection(this, axis, nodeIds);
  }

  canFlip(nodeIds?: string[]) {
    return canEditorFlip(this, nodeIds);
  }

  beginResizeSelection(options) {
    return beginEditorResizeSelection(this, options);
  }

  updateResizeSelection(session, options) {
    return updateEditorResizeSelection(this, session, options);
  }

  commitResizeSelection(session) {
    return commitEditorResizeSelection(this, session);
  }

  beginMoveSelection(options) {
    return beginEditorMoveSelection(this, options);
  }

  updateMoveSelection(session, options) {
    return updateEditorMoveSelection(this, session, options);
  }

  commitMoveSelection(session) {
    return commitEditorMoveSelection(this, session);
  }

  beginSelectionDrag(options) {
    return beginEditorSelectionDrag(this, options);
  }

  updateSelectionDrag(session, options) {
    return updateEditorSelectionDrag(this, session, options);
  }

  endSelectionDrag(session, options) {
    return endEditorSelectionDrag(this, session, options);
  }

  beginRotateSelection(options) {
    return beginEditorRotateSelection(this, options);
  }

  updateRotateSelection(session, options) {
    return updateEditorRotateSelection(this, session, options);
  }

  commitRotateSelection(session) {
    return commitEditorRotateSelection(this, session);
  }

  beginTextPathEdit(options) {
    return beginEditorTextPathEdit(this, options);
  }

  updateTextPathEdit(session, options) {
    return updateEditorTextPathEdit(this, session, options);
  }

  beginNodePlacement(options) {
    return beginEditorNodePlacement(this, options);
  }

  toggleVisibility(nodeId) {
    toggleEditorVisibility(this, nodeId);
  }

  sendToBack(nodeId) {
    sendEditorToBack(this, nodeId);
  }

  startEditing(node) {
    startEditorEditing(this, node);
  }

  updateNode(nodeId, updater) {
    updateEditorNode(this, nodeId, updater);
  }

  updateVectorContours(nodeId, contours, options) {
    return updateEditorVectorContours(this, nodeId, contours, options);
  }

  updateEditablePath(nodeId, contours, options) {
    return updateEditorEditablePath(this, nodeId, contours, options);
  }

  updateNodes(nodeIds, updater) {
    updateEditorNodes(this, nodeIds, updater);
  }

  updateSelectedNode(updater) {
    updateEditorSelectedNode(this, updater);
  }

  bringToFront(nodeId) {
    bringEditorToFront(this, nodeId);
  }

  isSelected(nodeId) {
    return isEditorSelected(this, nodeId);
  }

  loadDocument(contents) {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    return loadEditorDocument(this, contents);
  }

  async loadSvgDocument(
    svgSource: string,
    options?: ParseSvgDocumentOptions
  ) {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorSvgDocument(this, svgSource, options);
  }

  async loadFolderWorkspace(folder: OpenedFolderContents) {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorFolderWorkspace(this, folder);
  }

  async loadMultiFileCanvas(input: OpenedMultiFileCanvas) {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorMultiFileCanvas(this, input);
  }

  /** Fills this (empty) editor with an image wrapped in a matching artboard. */
  openImage(imageNode, options: { name: string }) {
    return openEditorImage(this, imageNode, options);
  }

  newDocument() {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    this.cancelRasterStroke();
    createNewEditorDocument(this);
  }

  registerNodeElement(nodeId, element) {
    if (element) {
      this.nodeElements.set(nodeId, element);
    } else {
      this.nodeElements.delete(nodeId);
    }
  }

  registerNodeTransformElement(nodeId, element) {
    const currentElement = this.nodeTransformElements.get(nodeId) || null;

    if (currentElement === element) {
      return;
    }

    if (element) {
      this.nodeTransformElements.set(nodeId, element);
    } else {
      this.nodeTransformElements.delete(nodeId);
    }

    this.notifyInteractionPreviewChanged();
  }

  serializeDocument() {
    return serializeEditorDocument(this);
  }

  async serializeDocumentAsync() {
    return await serializeEditorDocumentAsync(this);
  }

  createDocumentSaveCheckpoint(): DocumentSaveCheckpoint {
    return {
      effects: this.history.getAppliedEffects(),
      records: this.store.getRecords(),
    };
  }

  markDocumentSaved(checkpoint = this.createDocumentSaveCheckpoint()) {
    this.savedCheckpoint = checkpoint;
    this.notifyDirtyStateChanged();
  }

  markHistoryStep(name?: string) {
    commitOpenOptionScrub(this);
    return this.history.mark(name);
  }

  commitHistoryStep(mark: string | null, effect: HistoryEffect | null = null) {
    return this.history.commit(mark, effect);
  }

  cancelGesture(mark: string | null) {
    this.setSelectionDragPreview(null);
    this.setSnapGuides([]);
    return this.history.bailToMark(mark);
  }

  revertToMark(mark: string | null) {
    return this.history.bailToMark(mark);
  }

  redo() {
    commitOpenOptionScrub(this);
    return measurePerf(PERF_SPANS.historyRedoApply, () =>
      this.replayHistory("redo")
    );
  }

  undo() {
    commitOpenOptionScrub(this);
    return measurePerf(PERF_SPANS.historyUndoApply, () =>
      this.replayHistory("undo")
    );
  }

  // Comments. Writes stay out of undo; the author is the editor's person
  // unless an agent surface passes its own id.
  getCommentThreads(status?: CommentThreadStatus) {
    const threads = getLiveCommentThreads(this);
    return status
      ? threads.filter((thread) => getThreadStatus(thread) === status)
      : threads;
  }

  getThreadComments(threadId: string) {
    return getThreadComments(this, threadId);
  }

  getCommentPins() {
    return getCommentPins(this);
  }

  // A reply when `target` names a thread, else a new thread at the anchor.
  postComment(
    target: CommentAnchor | { threadId: string },
    body: string,
    authorId = this.commentAuthor.id
  ) {
    return "threadId" in target
      ? commentMutations.replyToThread(this, target.threadId, { authorId, body })
      : commentMutations.postThread(this, target, { authorId, body });
  }

  editComment(commentId: string, body: string) {
    commentMutations.editComment(this, commentId, body);
  }

  deleteComment(commentId: string) {
    commentMutations.deleteComment(this, commentId);
  }

  deleteThread(threadId: string) {
    commentMutations.deleteThread(this, threadId);
  }

  resolveThread(threadId: string) {
    commentMutations.resolveThread(this, threadId, this.commentAuthor.id);
  }

  reopenThread(threadId: string) {
    commentMutations.reopenThread(this, threadId);
  }

  setThreadWork(
    threadId: string,
    status: CommentWork["status"] | null,
    by = this.commentAuthor.id
  ) {
    commentMutations.setThreadWork(this, threadId, status, by);
  }

  moveThread(threadId: string, anchor: CommentAnchor) {
    commentMutations.moveThread(this, threadId, anchor);
  }

  openThread(threadId: string | null) {
    this.getState().setCommentUi({ openThreadId: threadId, pending: null });
  }

  startComment(anchor: CommentAnchor) {
    this.getState().setCommentUi({ openThreadId: null, pending: { anchor } });
  }

  closeComments() {
    this.getState().setCommentUi({ openThreadId: null, pending: null });
  }

  setShowResolvedComments(showResolved: boolean) {
    this.getState().setCommentUi({ showResolved });
  }

  resetHistory() {
    this.history.clear();
    this.pixelSelection.reset();
    this.editingHistoryMark = null;
    this.markDocumentSaved();
  }

  // tldraw `Editor.registerExternalContentHandler`: a null handler makes
  // that content kind a no-op.
  registerExternalContentHandler<Type extends ExternalContentType>(
    type: Type,
    handler: ExternalContentHandler<Type> | null
  ) {
    (this.externalContentHandlers as Record<string, unknown>)[type] = handler;
  }

  putExternalContent<Type extends ExternalContentType>(
    content: Extract<ExternalContent, { type: Type }>
  ) {
    const handler = this.externalContentHandlers[
      content.type
    ] as ExternalContentHandler<Type> | null;

    return handler ? handler(this, content) : Promise.resolve(null);
  }

  // tldraw `Editor.run`: one store transaction and, outside a gesture, one
  // undo step. `history: "ignore"` keeps the change out of undo.
  run<T>(fn: () => T, { history = "record" }: { history?: HistoryMode } = {}) {
    if (history !== "ignore") {
      commitOpenOptionScrub(this);
    }

    return this.history.run(fn, history);
  }

  getSnapshot(): PunchSnapshot {
    return getDocumentSnapshot(this);
  }

  loadSnapshot(snapshot: PunchSnapshot) {
    loadDocumentSnapshot(this, snapshot, { lane: MAIN_LANE });
  }

  // Store changes the session did not make itself (undo, remote merges,
  // snapshots, direct record writes) reach the `nodes` projection here.
  syncNodesFromStore({ force = false } = {}) {
    const nodes = this.projection.project(this.store.getRecords(), { force });
    const wasEditing = this.editingNodeId;
    this.getState().receiveNodes(nodes);

    // The edited text went away (a peer deleted it); its edit step ends
    // with it, or every later change folds into it and sync holds forever.
    if (wasEditing && !this.editingNodeId && this.editingHistoryMark) {
      this.commitHistoryStep(this.editingHistoryMark);
      this.editingHistoryMark = null;
    }
  }

  writeNodes(nodes: any[]) {
    this.isWritingNodes = true;

    try {
      writeNodesToStore(nodes, {
        onAssetWritten: (asset) => {
          this.assets.upload(asset);
        },
        projection: this.projection,
        resolveSrc: (asset) => this.assets.getSrc(asset),
        store: this.store,
      });
    } finally {
      this.isWritingNodes = false;
    }

    return this.projection.project(this.store.getRecords());
  }

  notifyDirtyStateChanged() {
    for (const listener of this.dirtyStateListeners) {
      listener();
    }

    this.notifyChange();
  }

  private replayHistory(direction: "redo" | "undo") {
    const historyTool = this.currentTool;
    const previousSelectedNodeIds = this.selectedNodeIds;
    const previousNodes = this.nodes;
    this.cancelRasterResize();
    this.cancelRasterStroke();
    const didReplay =
      direction === "undo" ? this.history.undo() : this.history.redo();

    if (!didReplay) {
      return false;
    }

    // Session-only steps (pixel selection) leave the nodes alone, so the
    // tool and layer selection stay as they are.
    if (this.nodes !== previousNodes) {
      this.getState().loadNodes(this.nodes);
      const restoredNodeIds = new Set(this.nodes.map((node) => node.id));
      const nextSelectedNodeIds = previousSelectedNodeIds.filter((nodeId) =>
        restoredNodeIds.has(nodeId)
      );

      if (nextSelectedNodeIds.length > 0) {
        this.getState().selectNodes(nextSelectedNodeIds);
      }
    }

    if (typeof window === "undefined") {
      this.onViewportChange?.();
    } else {
      window.requestAnimationFrame(() => {
        this.onViewportChange?.();
      });
    }

    historyTool.onHistoryChanged?.(direction);
    return true;
  }

  resetPasteSequence() {
    resetEditorPasteSequence(this);
  }

  finishEditingIfNeeded() {
    finishEditorEditingIfNeeded(this);
  }

  getNodeElement(nodeId) {
    return this.nodeElements.get(nodeId) || null;
  }

  getNodeTransformElement(nodeId) {
    return this.nodeTransformElements.get(nodeId) || null;
  }

  zoomIn() {
    this.interruptContinuousZoom("discrete-zoom");
    zoomEditorIn(this);
  }

  zoomOut() {
    this.interruptContinuousZoom("discrete-zoom");
    zoomEditorOut(this);
  }

  // Discrete zoom stops end a continuous zoom; a zoom-control scrub passes
  // `continuous` while its own session drives the camera.
  zoomTo(zoom, { continuous = false } = {}) {
    if (!continuous) {
      this.interruptContinuousZoom("discrete-zoom");
    }

    return zoomEditorTo(this, zoom);
  }

  get continuousZoom(): ContinuousZoomSession | null {
    return this.continuousZoomState.active;
  }

  getContinuousZoomExactRenderRevision() {
    return this.continuousZoomState.exactRenderRevision;
  }

  beginContinuousZoom(owner: ContinuousZoomOwner) {
    return beginEditorContinuousZoom(this.continuousZoomState, owner);
  }

  endContinuousZoom(
    session: ContinuousZoomSession | null,
    reason: ContinuousZoomEndReason = "end"
  ) {
    return endEditorContinuousZoom(this.continuousZoomState, session, reason);
  }

  interruptContinuousZoom(reason: ContinuousZoomEndReason) {
    return interruptEditorContinuousZoom(this.continuousZoomState, reason);
  }

  subscribeContinuousZoom(listener: () => void) {
    return subscribeEditorContinuousZoom(this.continuousZoomState, listener);
  }

  moveViewportTo(viewport) {
    return moveEditorViewportTo(this, viewport);
  }

  getViewportCenter() {
    return getEditorViewportCenter(this);
  }

  zoomViewportFromWheel(options) {
    return zoomEditorViewportFromWheel(this, options);
  }

  handleSpaceDown(event) {
    handleEditorSpaceDown(this, event);
  }

  handleSpaceUp(event) {
    handleEditorSpaceUp(this, event);
  }

  cancelPendingViewportFocus() {
    cancelEditorPendingViewportFocus(this);
  }

  pasteClipboardContent(content) {
    pasteEditorClipboardContent(this, content);
  }

  pasteText(text) {
    pasteEditorText(this, text);
  }

  scheduleViewportFocus(nodeIds, options = {}) {
    scheduleEditorViewportFocus(this, nodeIds, options);
  }

  focusCanvasBounds(bounds, options) {
    focusEditorCanvasBoundsInViewport(this, bounds, options);
  }

  loadLocalFontCatalog(loadCatalog, options) {
    return loadEditorLocalFontCatalog(this, loadCatalog, options);
  }
}

const shouldNotifyInteractionPreviewForSelectionDragPreview = (
  previousPreview,
  nextPreview
) => {
  const previousDelta = previousPreview?.delta;
  const nextDelta = nextPreview?.delta;

  return Boolean(
    previousPreview?.resize ||
      previousPreview?.rotate ||
      nextPreview?.resize ||
      nextPreview?.rotate ||
      previousDelta?.x !== nextDelta?.x ||
      previousDelta?.y !== nextDelta?.y
  );
};
