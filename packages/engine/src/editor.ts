import {
  type CommentAnchor,
  type CommentWork,
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  findFontFace,
  getMissingDocumentFonts,
  type LocalFontDescriptor,
  type LocalFontOption,
  type NodeDocument,
  type PunchFontFace,
  type PunchSnapshot,
  ROOT_PARENT_ID,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import { MAIN_LANE } from "@punchpress/store";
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
  canAlignStrokes as canEditorAlignStrokes,
  getAppearanceLayer as getEditorAppearanceLayer,
  getAppearanceLayerIds as getEditorAppearanceLayerIds,
  getPrimaryStrokeStyle as getEditorPrimaryStrokeStyle,
  getSelectionAppearance as getEditorSelectionAppearance,
} from "./appearance/appearance-inspection";
import type { Appearance } from "./appearance/appearance-types";
import {
  addEffect as addEditorEffect,
  moveEffect as moveEditorEffect,
  removeEffect as removeEditorEffect,
  setEffects as setEditorEffects,
  updateEffect as updateEditorEffect,
} from "./appearance/effects/effect-commands";
import {
  getEffect as getEditorEffect,
  getEffectIds as getEditorEffectIds,
  getSelectionEffects as getEditorSelectionEffects,
} from "./appearance/effects/effect-inspection";
import type { Effect } from "./appearance/effects/effect-model";
import {
  getClippingAction as getEditorClippingAction,
  toggleClipping as toggleEditorClipping,
} from "./appearance/masks/clipping";
import {
  addMask as addEditorMask,
  canAddMask as canAddEditorMask,
  deleteMask as deleteEditorMask,
  invertMask as invertEditorMask,
  type MaskSource,
  setMask as setEditorMask,
} from "./appearance/masks/layer-mask-commands";
import { getLayerMaskState as getEditorLayerMaskState } from "./appearance/masks/layer-mask-state";
import { getLayerThumbnail as getEditorLayerThumbnail } from "./appearance/masks/layer-thumbnails";
import { applyMask as applyEditorMask } from "./appearance/masks/mask-bake";
import type { MaskSettingsPatch } from "./appearance/masks/mask-link";
import { moveMask as moveEditorMask } from "./appearance/masks/mask-move";
import type { MaskPixelsListener } from "./appearance/masks/mask-surfaces";
import {
  editMask as editEditorMask,
  getMaskTarget as getEditorMaskTarget,
  getMaskView as getEditorMaskView,
  type MaskPart,
  viewMask as viewEditorMask,
} from "./appearance/masks/mask-target";
import {
  addVectorMask as addEditorVectorMask,
  deleteVectorMask as deleteEditorVectorMask,
  getVectorMaskPlan,
  setVectorMask as setEditorVectorMask,
  type VectorMaskSource,
} from "./appearance/masks/vector-mask-commands";
import { getCollaborators } from "./collaboration/collaborators";
import * as commentMutations from "./collaboration/comments/comment-mutations";
import { getCommentPins } from "./collaboration/comments/comment-pins";
import {
  type CommentThreadStatus,
  getLiveCommentThreads,
  getThreadComments,
  getThreadStatus,
} from "./collaboration/comments/comment-store";
import {
  type PointerPoint,
  setPointer as setEditorPointer,
  subscribePointer as subscribeEditorPointer,
} from "./collaboration/pointer";
import { getEditorDebugDump } from "./debug-dump";
import {
  copySelection as copyEditorSelection,
  pasteClipboardContent as pasteEditorClipboardContent,
  pasteText as pasteEditorText,
} from "./document/clipboard/clipboard-actions";
import { resetPasteSequence as resetEditorPasteSequence } from "./document/clipboard/clipboard-placement";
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
import {
  createDefaultExternalContentHandlers,
  type ExternalContent,
  type ExternalContentHandler,
  type ExternalContentType,
} from "./document/external-content/external-content";
import { blurEditor, focusEditor } from "./document/lifecycle/editor-focus";
import {
  disposeEditor,
  mountEditor,
} from "./document/lifecycle/editor-lifecycle";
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
import { openImage as openEditorImage } from "./document/open-image";
import type {
  OptionGroup,
  OptionScope,
  OptionScrub,
} from "./document/options/option-types";
import { getSelectionOptions as getEditorSelectionOptions } from "./document/options/selection-options";
import {
  beginOptionScrub as beginEditorOptionScrub,
  commitOpenOptionScrub,
  setOption as setEditorOption,
} from "./document/options/set-option";
import { getToolOptions as getEditorToolOptions } from "./document/options/tool-options";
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
import { measurePerf } from "./document/perf/perf-hooks";
import { PERF_SPANS } from "./document/perf/perf-labels";
import { writeNodesToStore } from "./document/records/write-nodes";
import {
  type DocumentSaveCheckpoint,
  getDocumentSnapshot,
  isDocumentDirty,
  loadDocumentSnapshot,
} from "./document/snapshot";
import type { OpenedFolderContents } from "./document/svg-document/folder-workspace";
import type { OpenedMultiFileCanvas } from "./document/svg-document/multi-file-open";
import type { ParseSvgDocumentOptions } from "./document/svg-document/parse-svg-document";
import { initializeEditorInstance } from "./editor-init";
import {
  type EditorFields,
  type EditorLocalFontCatalogLoader,
  type EditorOptions,
  type EditorPersistLastUsedFont,
  type EditorSelectionDragPreview,
  shouldNotifyInteractionPreviewForSelectionDragPreview,
} from "./editor-types";
import type { HistoryEffect, HistoryMode } from "./history/history-manager";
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
} from "./nodes/fonts/font-catalog-actions";
import {
  DEFAULT_EDITABLE_FONT_FAMILY,
  type FontManager,
} from "./nodes/fonts/font-manager";
import type { ProjectFontInput } from "./nodes/fonts/project-fonts";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "./nodes/node-capabilities";
import { isArtboardNode, isGroupNode } from "./nodes/node-tree";
import { beginNodePlacement as beginEditorNodePlacement } from "./nodes/placement/node-placement";
import type { Bounds, Point } from "./nodes/primitives/geometry-types";
import {
  getLayerPreviewClip as getEditorLayerPreviewClip,
  getLayerPreviewEffects as getEditorLayerPreviewEffects,
} from "./nodes/render-tree/layer-preview";
import { getPreviewPresentationPlan as getEditorPreviewPresentationPlan } from "./nodes/render-tree/preview-placement";
import { getRenderTree as getEditorRenderTree } from "./nodes/render-tree/render-tree";
import { getNodeX } from "./nodes/text/model";
import { getTextCaretStops } from "./nodes/text/text-caret-stops";
import { getVectorPathEditingChildId } from "./nodes/vector/vector-path-composition";
import {
  cancelRasterCrop as cancelEditorRasterCrop,
  commitRasterCrop as commitEditorRasterCrop,
  getRasterCropPreviewNode as getEditorRasterCropPreviewNode,
  startRasterCrop as startEditorRasterCrop,
  updateRasterCrop as updateEditorRasterCrop,
} from "./raster/crop";
import type { SelectionMode } from "./raster/pixel-selection/mask";
import {
  beginRasterResize as beginEditorRasterResize,
  cancelRasterResize as cancelEditorRasterResize,
  commitRasterResize as commitEditorRasterResize,
  resizeRaster as resizeEditorRaster,
  updateRasterResize as updateEditorRasterResize,
} from "./raster/resize";
import { getPathEditingInspectorState as getEditorPathEditingInspectorState } from "./selection/inspection/path/path-edit-inspector";
import { getSelectionBooleanOperations as getEditorSelectionBooleanOperations } from "./selection/inspection/selection-boolean-operations";
import {
  beginSelectionColorChange as beginEditorSelectionColorChange,
  cancelSelectionColorChange as cancelEditorSelectionColorChange,
  commitSelectionColorChange as commitEditorSelectionColorChange,
  getSelectionColorPreviewForNode as getEditorSelectionColorPreviewForNode,
  getSelectionColorPreviewNode as getEditorSelectionColorPreviewNode,
  getSelectionColorPreviewValue as getEditorSelectionColorPreviewValue,
  isSelectionColorPreviewAffectingNode as isEditorSelectionColorPreviewAffectingNode,
  updateSelectionColorChange as updateEditorSelectionColorChange,
} from "./selection/inspection/selection-colors";
import {
  getSelectionColorList as getEditorSelectionColorList,
  getSelectionInspection as getEditorSelectionInspection,
  getSelectionProperty as getEditorSelectionProperty,
} from "./selection/inspection/selection-inspection";
import {
  getCachedSelectionPropertiesSnapshot as getEditorCachedSelectionPropertiesSnapshot,
  getNodePropertySupport as getEditorNodePropertySupport,
  getSelectionProperties as getEditorSelectionProperties,
  getSelectionPropertiesKey as getEditorSelectionPropertiesKey,
  setSelectionColor as setEditorSelectionColor,
  setSelectionProperty as setEditorSelectionProperty,
} from "./selection/inspection/selection-properties";
import {
  getCurveNodeIdsTouchingMarquee as getEditorCurveNodeIdsTouchingMarquee,
  getNodeIdsInMarquee as getEditorNodeIdsInMarquee,
} from "./selection/marquee-select";
import {
  getCanvasTransformOverlayState as getEditorCanvasTransformOverlayState,
  getHoveredNodePreview as getEditorHoveredNodePreview,
  getTextPathOverlayState as getEditorTextPathOverlayState,
  getVectorPathOverlayState as getEditorVectorPathOverlayState,
} from "./selection/queries/canvas-overlay-queries";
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
} from "./selection/queries/node-queries";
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
  getSelectionBounds as getEditorSelectionBounds,
  getSelectionPreviewBounds as getEditorSelectionPreviewBounds,
} from "./selection/selection-bounds";
import {
  clickInsideSelection as clickEditorInsideSelection,
  findBoundsNodeIdAtPoint,
  findPaintedNodeIdAtPoint,
  getSelectionPressIntent as getEditorSelectionPressIntent,
} from "./selection/selection-press";
import {
  canFlip as canEditorFlip,
  type FlipAxis,
  flipSelection as flipEditorSelection,
} from "./selection/transform/flip-selection";
import {
  beginMoveSelection as beginEditorMoveSelection,
  commitMoveSelection as commitEditorMoveSelection,
  moveSelectionBy as moveEditorSelectionBy,
  updateMoveSelection as updateEditorMoveSelection,
} from "./selection/transform/move-selection";
import {
  beginResizeSelection as beginEditorResizeSelection,
  commitResizeSelection as commitEditorResizeSelection,
  resizeSelectionFromCorner as resizeEditorSelectionFromCorner,
  updateResizeSelection as updateEditorResizeSelection,
} from "./selection/transform/resize-selection";
import {
  beginRotateSelection as beginEditorRotateSelection,
  commitRotateSelection as commitEditorRotateSelection,
  rotateSelectionBy as rotateEditorSelectionBy,
  updateRotateSelection as updateEditorRotateSelection,
} from "./selection/transform/rotate-selection";
import {
  beginSelectionDrag as beginEditorSelectionDrag,
  endSelectionDrag as endEditorSelectionDrag,
  updateSelectionDrag as updateEditorSelectionDrag,
} from "./selection/transform/selection-drag";
import {
  beginTextPathEdit as beginEditorTextPathEdit,
  updateTextPathEdit as updateEditorTextPathEdit,
} from "./selection/transform/text-path-edit";
import { getSteppedBrushSize } from "./tools/brush-settings";
import {
  getRasterSurfaceBounds as getEditorRasterSurfaceBounds,
  getRasterSurfacePixelSize as getEditorRasterSurfacePixelSize,
  getRasterTargetState as getEditorRasterTargetState,
  getRasterWritableBounds as getEditorRasterWritableBounds,
} from "./tools/brush-target";
import { BrushTool } from "./tools/brush-tool";
import {
  getCharacterStyle as getEditorCharacterStyle,
  handleCharacterAdjustmentKeyDown,
  kern as kernEditingCharacters,
  setCharacterStyle as setEditorCharacterStyle,
  shiftBaseline as shiftEditingBaseline,
} from "./tools/editing/character-adjustments";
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
} from "./tools/editing/editing-actions";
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
} from "./tools/input/keyboard-shortcuts";
import {
  beginSelectionDragInteraction as beginEditorSelectionDragInteraction,
  beginSelectionRotationInteraction as beginEditorSelectionRotationInteraction,
  beginTextPathPositioningInteraction as beginEditorTextPathPositioningInteraction,
  endSelectionDragInteraction as endEditorSelectionDragInteraction,
  endSelectionRotationInteraction as endEditorSelectionRotationInteraction,
  endTextPathPositioningInteraction as endEditorTextPathPositioningInteraction,
  startPathEditing as startEditorPathEditing,
  stopPathEditing as stopEditorPathEditing,
} from "./tools/interaction/interaction-actions";
import {
  clearPathEditingPreview as clearEditorPathEditingPreview,
  commitPathEditingPreview as commitEditorPathEditingPreview,
  getPathEditingPreview as getEditorPathEditingPreview,
  getPathEditingPreviewContours as getEditorPathEditingPreviewContours,
  notifyPathEditingPreviewChanged as notifyEditorPathEditingPreviewChanged,
  setPathEditingPreview as setEditorPathEditingPreview,
  subscribePathEditingPreview as subscribeEditorPathEditingPreview,
} from "./tools/interaction/path-editing-preview";
import { PenTool } from "./tools/pen-tool";
import {
  getSelectionModeSetting,
  type SelectionToolSettings,
} from "./tools/selection/selection-tool-settings";
import type { Tool } from "./tools/tool";
import {
  beginContinuousZoom as beginEditorContinuousZoom,
  type ContinuousZoomEndReason,
  type ContinuousZoomOwner,
  type ContinuousZoomSession,
  endContinuousZoom as endEditorContinuousZoom,
  interruptContinuousZoom as interruptEditorContinuousZoom,
  subscribeContinuousZoom as subscribeEditorContinuousZoom,
} from "./viewport/continuous-zoom";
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
  getViewportCenter as getEditorViewportCenter,
  setViewport as setEditorViewport,
} from "./viewport/viewport-queries";
import { zoomViewportFromWheel as zoomEditorViewportFromWheel } from "./viewport/viewport-wheel-zoom";

// Intentional facade: keep the public editor API and durable subsystem wiring
// here, and move behavior-heavy implementation into capability modules.
export interface Editor extends EditorFields {
  id: string;
}

export class Editor {
  private readonly externalContentHandlers =
    createDefaultExternalContentHandlers();

  constructor(options: EditorOptions = {}) {
    initializeEditorInstance(this, options);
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

  get currentTool(): Tool {
    return (
      this.pixelSelection.colorRange.samplingTool ||
      this.tools.get(this.activeTool) ||
      (this.tools.get("pointer") as Tool)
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

  get editingNode(): TextNodeDocument | null {
    const node = this.getNode(this.editingNodeId);
    return node?.type === "text" ? node : null;
  }

  /** Caret or selected character range inside the text being edited. */
  get editingSelection() {
    return this.getState().editingSelection;
  }

  get editingText() {
    return this.getState().editingText;
  }

  get editingFont() {
    if (this.editingNode?.type !== "text") {
      return null;
    }

    return this.fonts.getLoadedFont(this.editingNode.font);
  }

  get editingFontFamily() {
    if (this.editingNode?.type !== "text") {
      return DEFAULT_EDITABLE_FONT_FAMILY;
    }

    return this.fonts.getEditableFontFamily(this.editingNode.font);
  }

  get editingPreviewNode(): NodeDocument | null {
    if (!this.editingNode) {
      return null;
    }

    if (this.editingNode.type !== "text") {
      return this.editingNode;
    }

    return {
      ...this.editingNode,
      warp: { kind: "none" as const },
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
    if (!(node?.type === "text" && this.editingFont && frame?.bounds)) {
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

  buildPreviewNodeGeometry(node: NodeDocument) {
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

  get selectedNodes(): NodeDocument[] {
    return this.selectedNodeIds
      .map((nodeId) => this.getNode(nodeId))
      .filter((node): node is NodeDocument => Boolean(node));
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

  preloadFontOptions(fonts: Parameters<typeof preloadEditorFontOptions>[1]) {
    preloadEditorFontOptions(this, fonts);
  }

  getFontPreviewState(font: Parameters<typeof getEditorFontPreviewState>[1]) {
    return getEditorFontPreviewState(this, font);
  }

  getFontPreviewFamily(font: Parameters<typeof getEditorFontPreviewFamily>[1]) {
    return getEditorFontPreviewFamily(this, font);
  }

  getFontAvailability(font: Parameters<typeof getEditorFontAvailability>[1]) {
    return getEditorFontAvailability(this, font);
  }

  getTextFallbackPreview(
    node: Parameters<typeof getEditorTextFallbackPreview>[1],
    geometry?: Parameters<typeof getEditorTextFallbackPreview>[2]
  ) {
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

  setDefaultFont(font: Parameters<typeof createLocalFontDescriptor>[0]) {
    this.defaultFont = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    this.notifyChange();
  }

  setBundledFonts(fonts: readonly (LocalFontDescriptor | LocalFontOption)[]) {
    setEditorBundledFonts(this, fonts);
  }

  setProjectFonts(fonts: readonly ProjectFontInput[]) {
    return setEditorProjectFonts(this, fonts);
  }

  setFontBytesLoader(
    loadFontBytes: Parameters<FontManager["setFontBytesLoader"]>[0]
  ) {
    this.fonts.setFontBytesLoader(loadFontBytes);
  }

  // Host faces passed after construction (tldraw `TLFontFace`) replace the
  // current list; text redraws with them.
  setFontFaces(fontFaces: readonly PunchFontFace[]) {
    this.fonts.fontFaces = fontFaces;
    this.fonts.cache.clear();
    this.sessionStore.getState().bumpFontRevision();
  }

  setLocalFontCatalogLoaders({
    getInitialCatalog,
    requestCatalog,
  }: {
    getInitialCatalog?: EditorLocalFontCatalogLoader | null;
    requestCatalog?: EditorLocalFontCatalogLoader | null;
  }) {
    this.getInitialLocalFontCatalog = getInitialCatalog || null;
    this.requestLocalFontCatalog = requestCatalog || null;
  }

  setLastUsedFontPersistence(
    persistLastUsedFont: EditorPersistLastUsedFont | null
  ) {
    this.persistLastUsedFont = persistLastUsedFont || null;
  }

  async initializeLocalFonts() {
    return await initializeEditorLocalFonts(this);
  }

  async requestLocalFonts() {
    return await requestEditorLocalFonts(this);
  }

  setLastUsedFont(font: Parameters<typeof setEditorLastUsedFont>[1]) {
    setEditorLastUsedFont(this, font);
  }

  applyLocalFontCatalog(
    catalog: Parameters<typeof applyEditorLocalFontCatalog>[1]
  ) {
    applyEditorLocalFontCatalog(this, catalog);
  }

  getNode(nodeId: string | null | undefined) {
    return this.nodeTree.getNode(this.nodes, nodeId);
  }

  getChildNodeIds(parentId = ROOT_PARENT_ID) {
    return this.nodeTree.getChildNodeIds(this.nodes, parentId);
  }

  getDescendantLeafNodeIds(nodeId: string) {
    return this.nodeTree.getDescendantLeafNodeIds(this.nodes, nodeId);
  }

  getEffectiveSelectionNodeIds(
    nodeIds: readonly string[] = this.selectedNodeIds
  ) {
    return this.nodeTree.getEffectiveSelectionNodeIds(this.nodes, nodeIds);
  }

  // Changes whenever the node's durable art inputs in the document change:
  // the node, its subtree, or an ancestor.
  getNodeArtRevision(nodeId: string) {
    return this.nodeTree.getArtRevision(this.nodes, nodeId);
  }

  getSelectionTargetNodeId(nodeId: string | null | undefined) {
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

  sharesPathEditingVisualOwner(
    nodeId: string | null | undefined,
    otherNodeId: string | null | undefined = this.pathEditingNodeId
  ) {
    if (!(nodeId && otherNodeId)) {
      return false;
    }

    return (
      this.getPathEditingVisualOwnerNodeId(nodeId) ===
      this.getPathEditingVisualOwnerNodeId(otherNodeId)
    );
  }

  isDescendantOf(
    nodeId: string | null | undefined,
    ancestorId: string | null | undefined
  ) {
    return this.nodeTree.isDescendantOf(this.nodes, nodeId, ancestorId);
  }

  isGroupNode(nodeId: string | null | undefined) {
    return isGroupNode(this.getNode(nodeId));
  }

  isArtboardNode(nodeId: string | null | undefined) {
    return isArtboardNode(this.getNode(nodeId));
  }

  isActiveLayer(nodeId: string | null | undefined) {
    return Boolean(nodeId && this.activeLayerId === nodeId);
  }

  isNodeEffectivelyVisible(nodeId: string | null | undefined): boolean {
    const node = this.getNode(nodeId);
    if (!node || node.visible === false) {
      return false;
    }

    if (node.parentId === ROOT_PARENT_ID) {
      return true;
    }

    return this.isNodeEffectivelyVisible(node.parentId);
  }

  getLayerRow(nodeId: string) {
    return getEditorLayerRow(this, nodeId);
  }

  getNodeGeometry(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeGeometry(this, nodeId) : null;
  }

  getNodeRenderGeometry(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeRenderGeometry(this, nodeId) : null;
  }

  hitTestNodePoint(
    nodeId: string,
    point: Point,
    options: Parameters<typeof hitTestEditorNodePoint>[3] = {}
  ) {
    return hitTestEditorNodePoint(this, nodeId, point, options);
  }

  getNodeRenderFrame(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeRenderFrame(this, nodeId) : null;
  }

  getNodeWorldCorners(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeWorldCorners(this, nodeId) : [];
  }

  getNodeWorldBounds(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeWorldBounds(this, nodeId) : null;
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

  getNodeRenderBounds(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeRenderBounds(this, nodeId) : null;
  }

  getNodeHitBounds(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeHitBounds(this, nodeId) : null;
  }

  getNodeEditCapabilities(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeEditCapabilities(this, nodeId) : null;
  }

  getNodeResizeMode(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeResizeMode(this, nodeId) : "none";
  }

  isRasterAspectRatioLocked(nodeId: string) {
    return this.rasterAspectRatioLocks.get(nodeId) ?? true;
  }

  setRasterAspectRatioLocked(nodeId: string, locked: boolean) {
    if (this.getNode(nodeId)?.type !== "image") {
      return false;
    }

    this.rasterAspectRatioLocks.set(nodeId, Boolean(locked));
    this.notifyInteractionPreviewChanged();
    return true;
  }

  getRasterResizeState(nodeId: string) {
    return this.rasterResizeStates.get(nodeId) ?? null;
  }

  resizeRaster(nodeId: string, size: Parameters<typeof resizeEditorRaster>[2]) {
    return resizeEditorRaster(this, nodeId, size);
  }

  beginRasterResize(nodeId: string) {
    return beginEditorRasterResize(this, nodeId);
  }

  updateRasterResize(
    session: Parameters<typeof updateEditorRasterResize>[1],
    size: Parameters<typeof updateEditorRasterResize>[2]
  ) {
    return updateEditorRasterResize(this, session, size);
  }

  commitRasterResize(session: Parameters<typeof commitEditorRasterResize>[1]) {
    return commitEditorRasterResize(this, session);
  }

  cancelRasterResize(nodeId?: string) {
    cancelEditorRasterResize(this, nodeId);
  }

  getNodeRotateMode(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeRotateMode(this, nodeId) : "none";
  }

  getEditablePathSession(nodeId = this.pathEditingNodeId) {
    return nodeId ? getEditorEditablePathSession(this, nodeId) : null;
  }

  getNodePropertySupport(nodeId: string | null | undefined) {
    return getEditorNodePropertySupport(this.getNode(nodeId));
  }

  setSelectionProperty(
    propertyId: Parameters<typeof setEditorSelectionProperty>[1],
    value: Parameters<typeof setEditorSelectionProperty>[2],
    nodeIds: readonly string[] = this.selectedNodeIds
  ) {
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
  getLayerPreviewEffects(
    layerId: string,
    effects: Parameters<typeof getEditorLayerPreviewEffects>[2]
  ) {
    return getEditorLayerPreviewEffects(this, layerId, effects);
  }

  getLayerPreviewClip(
    layerId: string,
    clip: Parameters<typeof getEditorLayerPreviewClip>[2]
  ) {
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

  setSelectionColor(
    selectionColorId: string,
    value: string,
    nodeIds: readonly string[] = this.selectedNodeIds
  ) {
    return setEditorSelectionColor(this, selectionColorId, value, nodeIds);
  }

  beginSelectionColorChange(
    selectionColorId: string,
    nodeIds: readonly string[] = this.selectedNodeIds
  ) {
    return beginEditorSelectionColorChange(this, selectionColorId, nodeIds);
  }

  updateSelectionColorChange(
    session: Parameters<typeof updateEditorSelectionColorChange>[1],
    value: string
  ) {
    return updateEditorSelectionColorChange(this, session, value);
  }

  commitSelectionColorChange(
    session: Parameters<typeof commitEditorSelectionColorChange>[1],
    value: string
  ) {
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

  getSelectionColorPreviewValue(
    nodeId: string,
    propertyId: string,
    currentValue: string | null | undefined
  ) {
    return getEditorSelectionColorPreviewValue(
      this,
      nodeId,
      propertyId,
      currentValue ?? ""
    );
  }

  isSelectionColorPreviewAffectingNode(nodeId: string) {
    return isEditorSelectionColorPreviewAffectingNode(this, nodeId);
  }

  getSelectionColorPreviewForNode(nodeId: string) {
    return getEditorSelectionColorPreviewForNode(this, nodeId);
  }

  // The node as rendering should paint it right now: durable state with any
  // live selection-color preview applied.
  getPaintNode(nodeId: string) {
    return getEditorSelectionColorPreviewNode(this, this.getNode(nodeId));
  }

  getSelectionBooleanOperations(nodeIds = this.selectedNodeIds) {
    return getEditorSelectionBooleanOperations(this, nodeIds);
  }

  canApplyBooleanOperation(
    operation: Parameters<typeof canEditorApplyBooleanOperation>[1],
    nodeIds: readonly string[] = this.selectedNodeIds
  ) {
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

  setVectorPathComposition(
    nodeId: string,
    pathComposition: Parameters<typeof setEditorVectorPathComposition>[2]
  ) {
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

  getNodeSelectionFrame(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeSelectionFrame(this, nodeId) : null;
  }

  getNodeTransformFrame(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeTransformFrame(this, nodeId) : null;
  }

  getNodeTransformBounds(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeTransformBounds(this, nodeId) : null;
  }

  getNodeFrame(nodeId: string | null | undefined) {
    return nodeId ? getEditorNodeFrame(this, nodeId) : null;
  }

  getSelectionTransformFrame(
    nodeIds: readonly string[] = this.selectedNodeIds,
    options?: Parameters<typeof getEditorSelectionTransformFrame>[2]
  ) {
    return getEditorSelectionTransformFrame(this, nodeIds, options);
  }

  getSelectionPreviewDelta(nodeIds: readonly string[] = this.selectedNodeIds) {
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
    const tool = this.tools.get("pen");
    return tool instanceof PenTool ? tool.getPreviewState() : null;
  }

  getPenHoverState() {
    const tool = this.tools.get("pen");
    return tool instanceof PenTool ? tool.getHoverState() : null;
  }

  getBrushToolSettings(toolId = this.activeTool) {
    if (!(toolId === "brush" || toolId === "eraser")) {
      return null;
    }

    const tool = this.tools.get(toolId);
    return tool instanceof BrushTool ? tool.getSettings() : null;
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

  setSnapGuides(guides: ReturnType<Editor["getState"]>["snapGuides"]) {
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

  getRasterTargetState(
    input?: Parameters<typeof getEditorRasterTargetState>[1]
  ) {
    return getEditorRasterTargetState(this, input);
  }

  /** True when a Brush or Eraser press at `point` would paint something. */
  canPaintAt(point: Point, tool = this.activeTool) {
    return this.pixelSelection.isQuickMask
      ? Boolean(this.pixelSelection.getGesturePlane(point))
      : this.getRasterTargetState({ point, tool }).enabled;
  }

  getRasterWritableBounds(nodeId: string | null | undefined) {
    return getEditorRasterWritableBounds(this, this.getNode(nodeId));
  }

  getRasterSurfaceBounds(nodeId: string | null | undefined) {
    return getEditorRasterSurfaceBounds(this, this.getNode(nodeId));
  }

  getRasterSurfacePixelSize(nodeId: string | null | undefined) {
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

  updateCrop(rect: Parameters<typeof updateEditorRasterCrop>[1]) {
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

  setBrushSettings(
    patch: Parameters<ReturnType<Editor["getState"]>["setBrushSettings"]>[0],
    toolId?: string
  ) {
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

  selectBrushPreset(presetId: string, toolId?: string) {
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
    const node = this.getNode(nodeId);
    return this.maskSurfaces.get(
      nodeId,
      node && "mask" in node ? node.mask : null
    );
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

  getNodeIdsInMarquee(marquee: Bounds) {
    return getEditorNodeIdsInMarquee(this, marquee);
  }

  getCurveNodeIdsTouchingMarquee(marquee: Bounds) {
    return getEditorCurveNodeIdsTouchingMarquee(this, marquee);
  }

  getSelectionBounds(nodeIds: readonly string[] = this.selectedNodeIds) {
    return getEditorSelectionBounds(this, nodeIds);
  }

  /** Selection bounds as drawn mid-gesture: move and resize previews. */
  getSelectionPreviewBounds(nodeIds: readonly string[] = this.selectedNodeIds) {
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

  addArtboardNode(point?: Point) {
    return addEditorArtboardNode(this, point);
  }

  addTextNode(point?: Point) {
    return addEditorTextNode(this, point);
  }

  addShapeNode(
    point?: Point,
    shape?: Parameters<typeof addEditorShapeNode>[2]
  ) {
    addEditorShapeNode(this, point, shape);
  }

  addVectorNode(point?: Point) {
    addEditorVectorNode(this, point);
  }

  addEmptyLayer() {
    return addEditorEmptyLayer(this);
  }

  insertNodes(
    nodes: NodeDocument[],
    options?: { at?: { x: number; y: number } | null }
  ) {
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

  deleteNode(nodeId: string) {
    this.cancelRasterResize(nodeId);
    deleteEditorNode(this, nodeId);
  }

  dispatchCanvasPointerDown(info: Parameters<Tool["onCanvasPointerDown"]>[0]) {
    if (this.pixelSelection.transform.session) {
      return this.pixelSelection.transform.onPointerDown(info);
    }
    return this.currentTool.onCanvasPointerDown(info);
  }

  dispatchCanvasPointerLeave(_info?: unknown) {
    return this.currentTool.onCanvasPointerLeave();
  }

  dispatchCanvasPointerMove(info: Parameters<Tool["onCanvasPointerMove"]>[0]) {
    return this.currentTool.onCanvasPointerMove(info);
  }

  dispatchNodePointerDown(info: Parameters<Tool["onNodePointerDown"]>[0]) {
    if (this.pixelSelection.transform.session && info.point) {
      return this.pixelSelection.transform.onPointerDown({
        point: info.point,
      });
    }
    return this.currentTool.onNodePointerDown(info);
  }

  duplicate(nodeId?: string) {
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

  handleEditingShortcutKeyDown(
    event: Parameters<typeof handleEditorEditingShortcutKeyDown>[1],
    key: string
  ) {
    return handleEditorEditingShortcutKeyDown(this, event, key);
  }

  handleCanvasShortcutKeyDown(
    event: Parameters<typeof handleEditorCanvasShortcutKeyDown>[1],
    key: string
  ) {
    return handleEditorCanvasShortcutKeyDown(this, event, key);
  }

  handleKeyDown(event: Parameters<typeof handleEditorKeyDown>[1]) {
    handleEditorKeyDown(this, event);
  }

  handlePenDirectSelectionModifierDown(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierDown>[1]
  ) {
    handleEditorPenDirectSelectionModifierDown(this, event);
  }

  handlePenDirectSelectionModifierUp(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierUp>[1]
  ) {
    handleEditorPenDirectSelectionModifierUp(this, event);
  }

  handlePenPointTypeToggleModifierDown(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierDown>[1]
  ) {
    handleEditorPenPointTypeToggleModifierDown(this, event);
  }

  handlePenPointTypeToggleModifierUp(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierUp>[1]
  ) {
    handleEditorPenPointTypeToggleModifierUp(this, event);
  }

  handleBlur() {
    handleEditorBlur(this);
  }

  get penPointTypeToggleModifierPressed() {
    return this.getState().penPointTypeToggleModifierPressed;
  }

  select(nodeId: string | null) {
    if (
      this.rasterCropSession &&
      (this.selectedNodeIds.length !== 1 || this.selectedNodeId !== nodeId)
    ) {
      this.commitCrop();
    }
    selectEditorNode(this, nodeId);
  }

  setSelectedNodes(nodeIds: readonly string[]) {
    if (
      this.rasterCropSession &&
      (nodeIds.length !== 1 || nodeIds[0] !== this.selectedNodeId)
    ) {
      this.commitCrop();
    }
    setEditorSelectedNodes(this, nodeIds);
  }

  getSelectionPressIntent(point: Point) {
    return getEditorSelectionPressIntent(this, point);
  }

  clickInsideSelection(
    point: Point,
    options?: Parameters<typeof clickEditorInsideSelection>[2]
  ) {
    return clickEditorInsideSelection(this, point, options);
  }

  // The topmost layer whose bounds hold the point, for hits that miss all
  // artwork.
  getBoundsNodeIdAtPoint(point: Point) {
    return findBoundsNodeIdAtPoint(this, point);
  }

  // The layer a press hits, as the pointer tool sees it before resolving
  // groups: topmost painted artwork, else the topmost layer whose bounds
  // hold the point.
  getNodeIdAtPoint(point: Point) {
    return (
      findPaintedNodeIdAtPoint(this, point) ||
      findBoundsNodeIdAtPoint(this, point)
    );
  }

  toggleSelection(nodeId: string) {
    if (this.rasterCropSession) {
      this.commitCrop();
    }
    toggleEditorSelection(this, nodeId);
  }

  ungroup(nodeId?: string) {
    ungroupEditorNodes(this, nodeId);
  }

  deselect(nodeId: string) {
    if (this.rasterCropSession) {
      this.commitCrop();
    }
    deselectEditorNode(this, nodeId);
  }

  setHoveredNode(nodeId: string | null) {
    return measurePerf(PERF_SPANS.hoverNodeSet, () => {
      this.getState().setHoveredNodeId(nodeId);
    });
  }

  setFocusedGroup(nodeId: string | null) {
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

  setHoveringSuppressed(isHoveringSuppressed: boolean) {
    this.getState().setHoveringSuppressed(isHoveringSuppressed);
  }

  setSelectionDragging(isSelectionDragging: boolean) {
    this.getState().setSelectionDragging(isSelectionDragging);
  }

  setSelectionDragPreview(
    selectionDragPreview: EditorSelectionDragPreview | null
  ) {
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

  setPathEditingPreview(
    nodeId: Parameters<typeof setEditorPathEditingPreview>[1],
    contours: Parameters<typeof setEditorPathEditingPreview>[2],
    options?: Parameters<typeof setEditorPathEditingPreview>[3]
  ) {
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
  setViewportInteracting(isViewportInteracting: boolean) {
    const wasInteracting = this.viewportInteracting;

    this.viewportHeld = isViewportInteracting;

    if (!isViewportInteracting) {
      this.viewportGestureActive = false;
    }

    this.syncViewportInteraction(wasInteracting);
  }

  // Gesture idle never ends an explicit hold.
  setViewportGestureActive(isGestureActive: boolean) {
    const wasInteracting = this.viewportInteracting;

    this.viewportGestureActive = isGestureActive;
    this.syncViewportInteraction(wasInteracting);
  }

  syncViewportInteraction(wasInteracting: boolean) {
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

  attachViewport(refs: Parameters<typeof attachEditorViewport>[1]) {
    attachEditorViewport(this, refs);
  }

  detachViewport(viewer: Parameters<typeof detachEditorViewport>[1]) {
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

  subscribeViewportPresentation(listener: () => void) {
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

  setSelectionRotating(isSelectionRotating: boolean) {
    this.getState().setSelectionRotating(isSelectionRotating);
  }

  subscribeInteractionPreview(listener: () => void) {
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
  subscribeDirtyState(listener: () => void) {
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

  subscribeSelectionDragPreview(listener: () => void) {
    this.selectionDragPreviewListeners.add(listener);

    return () => {
      this.selectionDragPreviewListeners.delete(listener);
    };
  }

  notifyPathEditingPreviewChanged() {
    notifyEditorPathEditingPreviewChanged(this);
  }

  subscribePathEditingPreview(listener: () => void) {
    return subscribeEditorPathEditingPreview(this, listener);
  }

  notifyPlacementSurfaceApplied() {
    for (const listener of this.placementSurfaceListeners) {
      listener();
    }
  }

  subscribePlacementSurface(listener: () => void) {
    this.placementSurfaceListeners.add(listener);

    return () => {
      this.placementSurfaceListeners.delete(listener);
    };
  }

  setTextPathPositioning(isTextPathPositioning: boolean) {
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

  ensureSelected(nodeId: string) {
    ensureEditorSelected(this, nodeId);
  }

  setActiveTool(toolId: string) {
    if (this.rasterCropSession && toolId !== this.activeTool) {
      this.commitCrop();
    }
    if (toolId === "hand" && toolId !== this.activeTool) {
      this.setViewportInteracting(false);
    }
    setEditorActiveTool(this, toolId);
  }

  setNextShapeKind(
    shape: Parameters<ReturnType<Editor["getState"]>["setNextShapeKind"]>[0]
  ) {
    this.getState().setNextShapeKind(shape);
  }

  setPathEditingNodeId(nodeId: string | null) {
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

  setPathEditingPoint(
    point: Parameters<ReturnType<Editor["getState"]>["setPathEditingPoint"]>[0]
  ) {
    if (point) {
      this.ensurePathEditingTargetForPointSelection();
    }

    this.getState().setPathEditingPoint(point);
  }

  setPathEditingPoints(
    points: Parameters<
      ReturnType<Editor["getState"]>["setPathEditingPoints"]
    >[0],
    primaryPoint: Parameters<
      ReturnType<Editor["getState"]>["setPathEditingPoints"]
    >[1] = null
  ) {
    if ((points?.length || 0) > 0) {
      this.ensurePathEditingTargetForPointSelection();
    }

    this.getState().setPathEditingPoints(points, primaryPoint);
  }

  clearPathEditingSelection() {
    this.ensurePathEditingTargetForPointSelection();
    this.getState().setPathEditingPoints([]);
  }

  getVectorPointType(nodeId: string, point = this.pathEditingPoint) {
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
    pointType: Parameters<typeof setEditorVectorPointType>[3],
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
    pointType: Parameters<typeof setEditorPathPointType>[3],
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
    cornerRadius: number,
    nodeId = this.pathEditingNodeId,
    point = this.pathEditingPoint,
    sourceNode: Parameters<typeof setEditorPathPointCornerRadius>[4] = null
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
    cornerRadius: number,
    nodeId = this.pathEditingNodeId,
    sourceNode: Parameters<typeof setEditorPathCornerRadius>[3] = null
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

  insertVectorPoint(
    target: Parameters<typeof insertEditorVectorPoint>[2],
    nodeId = this.pathEditingNodeId
  ) {
    if (!nodeId) {
      return false;
    }

    return insertEditorVectorPoint(this, nodeId, target);
  }

  insertPathPoint(
    target: Parameters<typeof insertEditorPathPoint>[2],
    nodeId = this.pathEditingNodeId
  ) {
    if (!nodeId) {
      return false;
    }

    return insertEditorPathPoint(this, nodeId, target);
  }

  moveSelectedPathPointsBy(delta: Point, nodeId = this.pathEditingNodeId) {
    if (!(nodeId && delta)) {
      return false;
    }

    return moveEditorSelectedPathPointsBy(this, nodeId, delta);
  }

  setEditingText(value: string) {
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

  handleTextEditingKeyDown(
    event: Parameters<typeof handleCharacterAdjustmentKeyDown>[1]
  ) {
    return handleCharacterAdjustmentKeyDown(this, event);
  }

  setSelectedText(text: string) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, { text });
    return this.selectedNodeId;
  }

  setSelectedFont(font: Parameters<typeof createLocalFontDescriptor>[0]) {
    if (!this.selectedNode) {
      return null;
    }

    updateEditorSelectedNode(this, {
      font: createLocalFontDescriptor(font),
    });
    return this.selectedNodeId;
  }

  setNodeOrder(nodeIds: readonly string[], parentId?: string) {
    setEditorNodeOrder(this, nodeIds, parentId);
  }

  moveNodeToParent(
    nodeId: string,
    parentId: string,
    beforeNodeId?: string | null
  ) {
    moveEditorNodeToParent(this, nodeId, parentId, beforeNodeId);
  }

  renameGroup(nodeId: string, name: string) {
    renameEditorGroup(this, nodeId, name);
  }

  setViewportZoom(zoom: number) {
    this.setViewport({ zoom });
  }

  setViewport(viewport: Parameters<typeof setEditorViewport>[1]) {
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

  moveSelectionBy(options: Parameters<typeof moveEditorSelectionBy>[1]) {
    return moveEditorSelectionBy(this, options);
  }

  resizeSelectionFromCorner(
    options?: Parameters<typeof resizeEditorSelectionFromCorner>[1]
  ) {
    return resizeEditorSelectionFromCorner(this, options);
  }

  rotateSelectionBy(options: Parameters<typeof rotateEditorSelectionBy>[1]) {
    return rotateEditorSelectionBy(this, options);
  }

  /** Mirrors the selection (or `nodeIds`) across its center. */
  flip(axis: FlipAxis, nodeIds?: string[]) {
    return flipEditorSelection(this, axis, nodeIds);
  }

  canFlip(nodeIds?: string[]) {
    return canEditorFlip(this, nodeIds);
  }

  beginResizeSelection(
    options: Parameters<typeof beginEditorResizeSelection>[1]
  ) {
    return beginEditorResizeSelection(this, options);
  }

  updateResizeSelection(
    session: Parameters<typeof updateEditorResizeSelection>[1],
    options?: Parameters<typeof updateEditorResizeSelection>[2]
  ) {
    return updateEditorResizeSelection(this, session, options);
  }

  commitResizeSelection(
    session: Parameters<typeof commitEditorResizeSelection>[1]
  ) {
    return commitEditorResizeSelection(this, session);
  }

  beginMoveSelection(options?: Parameters<typeof beginEditorMoveSelection>[1]) {
    return beginEditorMoveSelection(this, options);
  }

  updateMoveSelection(
    session: Parameters<typeof updateEditorMoveSelection>[1],
    options?: Parameters<typeof updateEditorMoveSelection>[2]
  ) {
    return updateEditorMoveSelection(this, session, options);
  }

  commitMoveSelection(
    session: Parameters<typeof commitEditorMoveSelection>[1]
  ) {
    return commitEditorMoveSelection(this, session);
  }

  beginSelectionDrag(options?: Parameters<typeof beginEditorSelectionDrag>[1]) {
    return beginEditorSelectionDrag(this, options);
  }

  updateSelectionDrag(
    session: Parameters<typeof updateEditorSelectionDrag>[1],
    options?: Parameters<typeof updateEditorSelectionDrag>[2]
  ) {
    return updateEditorSelectionDrag(this, session, options);
  }

  endSelectionDrag(
    session: Parameters<typeof endEditorSelectionDrag>[1],
    options?: Parameters<typeof endEditorSelectionDrag>[2]
  ) {
    return endEditorSelectionDrag(this, session, options);
  }

  beginRotateSelection(
    options?: Parameters<typeof beginEditorRotateSelection>[1]
  ) {
    return beginEditorRotateSelection(this, options);
  }

  updateRotateSelection(
    session: Parameters<typeof updateEditorRotateSelection>[1],
    options?: Parameters<typeof updateEditorRotateSelection>[2]
  ) {
    return updateEditorRotateSelection(this, session, options);
  }

  commitRotateSelection(
    session: Parameters<typeof commitEditorRotateSelection>[1]
  ) {
    return commitEditorRotateSelection(this, session);
  }

  beginTextPathEdit(options?: Parameters<typeof beginEditorTextPathEdit>[1]) {
    return beginEditorTextPathEdit(this, options);
  }

  updateTextPathEdit(
    session: Parameters<typeof updateEditorTextPathEdit>[1],
    options?: Parameters<typeof updateEditorTextPathEdit>[2]
  ) {
    return updateEditorTextPathEdit(this, session, options);
  }

  beginNodePlacement(options?: Parameters<typeof beginEditorNodePlacement>[1]) {
    return beginEditorNodePlacement(this, options);
  }

  toggleVisibility(nodeId: string) {
    toggleEditorVisibility(this, nodeId);
  }

  sendToBack(nodeId?: string) {
    sendEditorToBack(this, nodeId);
  }

  startEditing(node: Parameters<typeof startEditorEditing>[1]) {
    startEditorEditing(this, node);
  }

  updateNode(nodeId: string, updater: Parameters<typeof updateEditorNode>[2]) {
    updateEditorNode(this, nodeId, updater);
  }

  updateVectorContours(
    nodeId: string,
    contours: Parameters<typeof updateEditorVectorContours>[2],
    options?: Parameters<typeof updateEditorVectorContours>[3]
  ) {
    return updateEditorVectorContours(this, nodeId, contours, options);
  }

  updateEditablePath(
    nodeId: string,
    contours: Parameters<typeof updateEditorEditablePath>[2],
    options?: Parameters<typeof updateEditorEditablePath>[3]
  ) {
    return updateEditorEditablePath(this, nodeId, contours, options);
  }

  updateNodes(
    nodeIds: readonly string[],
    updater: Parameters<typeof updateEditorNodes>[2]
  ) {
    updateEditorNodes(this, nodeIds, updater);
  }

  updateSelectedNode(updater: Parameters<typeof updateEditorSelectedNode>[1]) {
    updateEditorSelectedNode(this, updater);
  }

  bringToFront(nodeId?: string) {
    bringEditorToFront(this, nodeId);
  }

  isSelected(nodeId: string) {
    return isEditorSelected(this, nodeId);
  }

  loadDocument(contents: Parameters<typeof loadEditorDocument>[1]) {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    return loadEditorDocument(this, contents);
  }

  async loadSvgDocument(svgSource: string, options?: ParseSvgDocumentOptions) {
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
  openImage(
    imageNode: Parameters<typeof openEditorImage>[1],
    options: { name: string }
  ) {
    return openEditorImage(this, imageNode, options);
  }

  newDocument() {
    this.cancelRasterResize();
    this.rasterAspectRatioLocks.clear();
    this.cancelRasterStroke();
    createNewEditorDocument(this);
  }

  registerNodeElement(nodeId: string, element: HTMLElement | null) {
    if (element) {
      this.nodeElements.set(nodeId, element);
    } else {
      this.nodeElements.delete(nodeId);
    }
  }

  registerNodeTransformElement(nodeId: string, element: HTMLElement | null) {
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
      ? commentMutations.replyToThread(this, target.threadId, {
          authorId,
          body,
        })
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

  writeNodes(nodes: NodeDocument[]) {
    this.isWritingNodes = true;

    try {
      writeNodesToStore(nodes, {
        onAssetWritten: (asset) => {
          void this.assets.upload(asset);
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

  getNodeElement(nodeId: string) {
    return this.nodeElements.get(nodeId) || null;
  }

  getNodeTransformElement(nodeId: string) {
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
  zoomTo(zoom: number, { continuous = false } = {}) {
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

  moveViewportTo(viewport: Parameters<typeof moveEditorViewportTo>[1]) {
    return moveEditorViewportTo(this, viewport);
  }

  getViewportCenter() {
    return getEditorViewportCenter(this);
  }

  zoomViewportFromWheel(
    options: Parameters<typeof zoomEditorViewportFromWheel>[1]
  ) {
    return zoomEditorViewportFromWheel(this, options);
  }

  handleSpaceDown(event: Parameters<typeof handleEditorSpaceDown>[1]) {
    handleEditorSpaceDown(this, event);
  }

  handleSpaceUp(event: Parameters<typeof handleEditorSpaceUp>[1]) {
    handleEditorSpaceUp(this, event);
  }

  cancelPendingViewportFocus() {
    cancelEditorPendingViewportFocus(this);
  }

  pasteClipboardContent(
    content: Parameters<typeof pasteEditorClipboardContent>[1]
  ) {
    pasteEditorClipboardContent(this, content);
  }

  pasteText(text: string) {
    pasteEditorText(this, text);
  }

  scheduleViewportFocus(
    nodeIds: Parameters<typeof scheduleEditorViewportFocus>[1],
    options: Parameters<typeof scheduleEditorViewportFocus>[2] = {}
  ) {
    scheduleEditorViewportFocus(this, nodeIds, options);
  }

  focusCanvasBounds(
    bounds: Parameters<typeof focusEditorCanvasBoundsInViewport>[1],
    options?: Parameters<typeof focusEditorCanvasBoundsInViewport>[2]
  ) {
    focusEditorCanvasBoundsInViewport(this, bounds, options);
  }

  loadLocalFontCatalog(
    loadCatalog: Parameters<typeof loadEditorLocalFontCatalog>[1],
    options?: Parameters<typeof loadEditorLocalFontCatalog>[2]
  ) {
    return loadEditorLocalFontCatalog(this, loadCatalog, options);
  }
}
