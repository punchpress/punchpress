export {
  type CreateVectorCornerRadiusDragControllerOptions,
  createVectorCornerRadiusDragController,
} from "./corner-radius-drag-controller";
export {
  getVectorCornerRadiusDragContours,
  type VectorCornerRadiusDragContoursOptions,
} from "./corner-radius-drag";
export {
  getVectorCornerRadiusFromWidgetDrag,
  getVectorCornerRadiusFromWidgetDragDelta,
  getVectorCornerWidgetDisplayGeometry,
  getVectorCornerWidgetGeometry,
  type VectorCornerWidgetGeometryOptions,
} from "./corner-widget-geometry";
export {
  closeVectorContourByDraggingEndpoint,
  type FinalizeVectorEndpointDragResult,
  finalizeVectorEndpointDrag,
} from "./endpoint-close";
export {
  applyVectorEndpointDragTargetChrome,
  getVectorEndpointDragCursorCompanion,
} from "./endpoint-drag-feedback";
export {
  getVectorDraggedEndpointPreviewPoint,
  getVectorEndpointCloseTarget,
  getVectorEndpointSnapTargets,
  resolveVectorEndpointDragTarget,
  shouldSnapVectorEndpointClose,
  type VectorEndpointSnapTarget,
} from "./endpoint-targets";
export { getVectorBezierHandleAppearance } from "./handle-appearance";
export {
  getVectorAnchorHoverHaloRadiusPx,
  getVectorHoverHaloFillAlpha,
  getVectorHoverHaloStrokeWidthPx,
} from "./hover-halo";
export {
  createLocalContourPath,
  findVectorPathInsertTarget,
  splitVectorContourAtOffset,
  type VectorPathInsertTarget,
} from "./paper-point-insert";
export { createVectorPaperSession } from "./paper-session";
export {
  createAnchorItem,
  createHandleItem,
  createHandleLine,
  createHoverHaloItem,
  createPreviewAnchorItem,
  createPreviewHandleItem,
  createPreviewHandleLine,
  refreshSegmentChrome,
  type VectorSegmentChrome,
} from "./paper-session-render";
export {
  DEFAULT_VECTOR_PAPER_THEME_TOKENS,
  getSceneStyles,
  getZeroPoint,
  HANDLE_HOVER_RADIUS_PX,
  PREVIEW_DASH_ARRAY,
  projectPoint,
  projectVector,
  type VectorPaperSceneStyles,
} from "./paper-session-styles";
export {
  getPenHoverCursorMode,
  getPenHoverIntentLabel,
  getVectorPenHoverCursorCompanion,
  resolveVectorPenHoverAction,
  type VectorPenHoverCursorState,
} from "./pen-hover";
export {
  getPenPreviewEndpoint,
  getPenPreviewHandleAppearance,
  getPenPreviewHandleIn,
  getPenPreviewHandleOut,
  shouldShowPenPreviewGhostAnchor,
  shouldShowPenPreviewHandles,
} from "./pen-preview";
export {
  getVectorPathGuideMatrix,
  getVectorPathTransformTargetStyle,
  type VectorPathHostMetrics,
  type VectorPathTransformTargetStyle,
} from "./scene-geometry";
export type {
  ActivePointDrag,
  HoveredPoint,
  PaperToolEvent,
  PendingPress,
  PenHoverTarget,
  PenPreviewState,
  PenPreviewTarget,
  VectorCornerCurveSegment,
  VectorCornerDragIdentity,
  VectorCornerDragScope,
  VectorCornerDragSession,
  VectorCornerWidgetGeometry,
  VectorCursorCompanion,
  VectorEndpointDragTarget,
  VectorMatrix2D,
  VectorPaperSessionHandle,
  VectorPaperSessionHost,
  VectorPaperSessionInteractionPolicy,
  VectorPaperSessionOptions,
  VectorPaperSessionScene,
  VectorPaperSessionSyncOptions,
  VectorPaperThemeTokens,
  VectorPathCursorMode,
  VectorPathPoint,
  VectorPathPointRole,
  VectorPoint2D,
} from "./types";
export {
  type CreateVectorCornerDragSessionOptions,
  createVectorCornerDragSession,
  getVectorCornerDragIdentity,
  getVectorCornerPointByIdentity,
} from "./vector-corner-drag-session";
export {
  getHoveredVectorCornerCurveSegment,
  getMaxedVectorCornerCurveSegments,
  getVectorCornerCurveSegmentsForPoints,
  getVisibleVectorCornerHandlePoints,
  getVisibleVectorCornerHandles,
  shouldAdjustSelectedCornerPoints,
} from "./vector-corner-radius-points";
export {
  shouldShowBezierHandlesForPoint,
  shouldShowSelectedAnchorForPoint,
} from "./vector-path-selection-chrome";
