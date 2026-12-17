export { isTransparentArtboardBackground } from "./artboard/artboard-background";
export { getTopmostArtboardAtPoint } from "./artboard/artboard-hit-test";
export {
  createDefaultArtboardNode,
  getNextArtboardName,
} from "./artboard/model";
export { createDefaultEmptyNode, getNextLayerName } from "./empty/model";
export { DEFAULT_EDITABLE_FONT_FAMILY } from "./fonts/font-manager";
export type { OpenTypeFont } from "./fonts/opentype-types";
export {
  parseProjectFontEntry,
  type ProjectFontEntry,
  type ProjectFontInput,
} from "./fonts/project-fonts";
export { createDefaultGroupNode, getNextGroupName } from "./group/model";
export { getImageNodeBounds } from "./image/image-capabilities";
export { createDefaultImageNode } from "./image/model";
export { getScaledImageNodeUpdate } from "./image/resize";
export {
  buildNodeCapabilityGeometry,
  canNodePersistPathEditing,
  getNodeEditablePathSession,
  getNodeEditCapabilities,
  getNodeFrameFromGeometry,
  getNodeHitBounds,
  getNodeResizeMode,
  getNodeRotateMode,
  getNodeSourceKind,
  getNodeSurfaceFrame,
  getNodeSurfaceGeometry,
  getNodeSurfaceLocalBounds,
} from "./node-capabilities";
export type {
  EditablePathSession,
  LegacyVectorNodeWithContours,
  NodeEditCapabilities,
  NodeFrame,
  NodeGeometryPath,
  NodeRenderGeometry,
  NodeResizeMode,
  NodeRotateMode,
  PathEditingPointRef,
  TextPathGuide,
} from "./node-capabilities-types";
export { toTransformedWorldFrame } from "./node-frame-utils";
export {
  getNodePropertyIds,
  supportsNodeProperty,
} from "./node-property-support";
export {
  createNodeMap,
  getAncestorNodeIds,
  getChildIdsByParent,
  getChildNodeIds,
  getChildNodes,
  getDescendantLeafNodeIds,
  getNodeParentId,
  getSubtreeNodeIds,
  getTreeOrderedNodes,
  getTreeScopeParentId,
  isArtboardNode,
  isContainerNode,
  isContentContainerNode,
  isDescendantOf,
  isEmptyNode,
  isGroupNode,
  isImageNode,
  isPathNode,
  isShapeNode,
  isTextNode,
  isVectorNode,
  rebuildTreeOrder,
} from "./node-tree";
export { createDefaultPathNode } from "./path/model";
export {
  getPathNodeContour,
  getPathNodeContourCount,
  getPathNodeContours,
  getPathNodePrimaryContour,
  normalizePathNodeContours,
  withPathNodeContours,
} from "./path/path-contours";
export { buildPathNodeGeometry } from "./path/path-engine";
export { placeNodesInArtboardAt } from "./placement/artboard-insert";
export { getArtboardParentPatch } from "./placement/artboard-parent";
export {
  getErgonomicShapePatch,
  getErgonomicTextPatch,
} from "./placement/ergonomic-starter-size";
export {
  fitFirstAddedNode,
  shouldFitFirstAddedNode,
} from "./placement/first-add-fit";
export { beginNodePlacement } from "./placement/node-placement";
export type { NodePlacementSession } from "./placement/shape-placement";
export { getContrastTextPatch } from "./placement/text-contrast-fill";
export {
  convexPolygonsOverlap,
  getConvexHull,
} from "./primitives/convex-polygon";
export {
  areCornerRadiiEquivalent,
  clampCornerRadius,
} from "./primitives/corner-radius";
export {
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "./primitives/dom";
export type {
  Bounds,
  BoundsEdges,
  HasTransform,
  HitTestOptions,
  Point,
  ResizeCorner,
  ResizeDirection,
  ResizeHandle,
  Size,
  TransformFrame,
} from "./primitives/geometry-types";
export {
  getCornerPointFromBounds,
  getResizeAnchorFromBounds,
  getResizeCorner,
  getResizedNodeUpdate,
  getScaledGroupNodeUpdate,
  getScaledPathEditingNodeUpdate,
} from "./primitives/group-resize";
export {
  createPaintedHitRegion,
  withNodeGeometryBehavior,
} from "./primitives/node-geometry";
export type {
  PaperMatrixLike,
  PaperPathLike,
  PaperPointLike,
  PaperScopeLike,
  PaperSegmentLike,
} from "./primitives/paper-types";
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
} from "./primitives/pointer-distance";
export {
  getFromCenterPointer,
  getNodeWorldCenter,
} from "./primitives/resize-from-center";
export {
  getLocalBoundsCenter,
  getLocalPointFromTransformFrame,
  getNodeLocalPoint,
  getNodeRotationCenter,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldPoint,
  getNodeWorldTransform,
  getRotatedNodeUpdate,
  getWorldPointFromTransformFrame,
  rotatePointAround,
  rotateVector,
} from "./primitives/rotation";
export { getResizedShapeNodeUpdate } from "./primitives/shape-resize";
export {
  type CompositeNode,
  type CompositePlan,
  type CompositeUnit,
  getCompositePlan,
} from "./render-tree/composite-plan";
export {
  createOutputInkReader,
  getDocumentInkSource,
  getEditorInkSource,
  type InkSource,
  unionBounds,
} from "./render-tree/output-ink";
export type {
  PreviewPresentationPlan,
  PreviewTarget,
} from "./render-tree/preview-placement";
export type {
  RenderComposite,
  RenderItem,
  RenderLayer,
  RenderLeaf,
  RenderTree,
} from "./render-tree/render-tree";
export { createDefaultShapeNode } from "./shape/model";
export {
  canRoundShapePoint,
  createPathNodeFromShape,
  getShapeCornerRadiusSummary,
  getShapeCornerRadiusSummaryForPoints,
  getShapeEditablePathContours,
  getShapePathEditResult,
  getShapePointCornerControl,
  setShapeCornerRadius,
  setShapePointCornerRadius,
} from "./shape/shape-engine";
export {
  type CharacterStyle,
  getGraphemeEnds,
  getKerningIndexes,
  getSelectedCharacterIndexes,
  remapCharacterStyles,
  updateCharacterStyles,
} from "./text/character-styles";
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
} from "./text/model";
export { getTextCaretStops } from "./text/text-caret-stops";
export {
  getArchGuide,
  getCircleGuide,
  getCirclePointAngleDeg,
  getSlantGuide,
  getWaveGuide,
  normalizeLoop,
} from "./text/text-path";
export { getTextNodePlacementOrigin } from "./text/text-placement";
export { resolveTrackingPx, TEXT_TRACKING_RANGE } from "./text/tracking";
export {
  estimateBounds,
  inflateBounds,
  layoutGlyphs,
} from "./text/warp-layout";
export { VECTOR_ANCHOR_INTERACTION_RADIUS_PX } from "./vector/interaction-constants";
export {
  createDefaultVectorContainerNode,
  createDefaultVectorContour,
  createDefaultVectorNode,
} from "./vector/model";
export {
  getVectorPathCursorMode,
  isVectorPathPointRole,
} from "./vector/path-edit-interaction";
export {
  deleteVectorPoint,
  setVectorPointHandlesFromAnchorDrag,
  setVectorPointType,
  updateVectorPointHandle,
} from "./vector/point-edit";
export { constrainHandleAngle } from "./vector/point-handle-math";
export {
  findVectorPathInsertTarget,
  insertVectorPoint,
  splitVectorContourAtParameter,
} from "./vector/point-insert";
export {
  appendVectorContourSegment,
  closeVectorContour,
  createOpenVectorContour,
  replaceVectorContourSegment,
  reverseVectorContour,
} from "./vector/vector-contour-operations";
export {
  canRoundVectorPoint,
  getEligibleVectorCornerPoints,
  getStableVectorCornerRadiusMax,
  getUniformVectorCornerRadius,
  getVectorCornerRadiusSummary,
  getVectorPointCornerControl,
  setAllVectorPointCornerRadii,
  setVectorPointCornerRadius,
} from "./vector/vector-corner-controls";
export {
  toInternalEditorNodes,
  toSerializableDocumentNodes,
} from "./vector/vector-document-conversion";
export { buildVectorNodeGeometry } from "./vector/vector-engine";
export {
  getVectorChildPathNodes,
  getVectorPathComposition,
  getVectorPathEditingChildId,
  isBooleanPathComposition,
  isVectorPathComposition,
} from "./vector/vector-path-composition";
export { buildVectorRenderGeometry } from "./vector/vector-render-geometry";
export type { ContourOwnedVectorNode } from "./vector/vector-types";
