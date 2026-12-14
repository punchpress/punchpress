import { type Editor, isSamePathPoint } from "@punchpress/engine";
import {
  createVectorCornerDragSession,
  createVectorCornerRadiusDragController,
  DEFAULT_VECTOR_PAPER_THEME_TOKENS,
  getVectorCornerWidgetDisplayGeometry,
  getVectorCornerWidgetGeometry,
  getVectorPathGuideMatrix,
  getVectorPathTransformTargetStyle,
  getVectorPenHoverCursorCompanion as engineGetVectorPenHoverCursorCompanion,
  getVisibleVectorCornerHandles,
  resolveVectorPenHoverAction as engineResolveVectorPenHoverAction,
  shouldAdjustSelectedCornerPoints,
  type VectorCornerDragScope,
  type VectorCornerDragSession,
  type VectorMatrix2D,
  type VectorPaperThemeTokens,
  type VectorPathHostMetrics,
  type VectorPathPoint,
  type VectorPoint2D,
} from "@punchpress/engine/vector-path";
import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";

export const getDefaultVectorPaperThemeTokens = (): VectorPaperThemeTokens => {
  return DEFAULT_VECTOR_PAPER_THEME_TOKENS;
};

export const getVectorPenHoverCursorCompanion = (
  ...args: Parameters<typeof engineGetVectorPenHoverCursorCompanion>
) => {
  return engineGetVectorPenHoverCursorCompanion(...args);
};

export const resolveVectorPenHoverAction = (
  ...args: Parameters<typeof engineResolveVectorPenHoverAction>
) => {
  return engineResolveVectorPenHoverAction(...args);
};

export const isSameVectorPathPoint = (
  left: VectorPathPoint | null | undefined,
  right: VectorPathPoint | null | undefined
) => {
  return isSamePathPoint(left, right);
};

export const projectVectorPathOverlay = ({
  geometry,
  isPathEditing,
  metrics,
  node,
  previewDelta,
  zoom,
}: {
  geometry: Parameters<typeof getVectorPathGuideMatrix>[1] | null;
  isPathEditing: boolean;
  metrics: VectorPathHostMetrics | null;
  node: NodeDocument | null;
  previewDelta: VectorPoint2D | null;
  zoom: number;
}) => {
  const transformTargetStyle =
    geometry && metrics && node && isPathEditing
      ? getVectorPathTransformTargetStyle(
          node,
          geometry,
          metrics,
          zoom,
          previewDelta
        )
      : null;
  const matrix =
    geometry && metrics && node
      ? getVectorPathGuideMatrix(node, geometry, metrics, zoom, previewDelta)
      : null;

  return { matrix, transformTargetStyle };
};

export const getVisibleVectorCornerHandlesForNode = (
  contours: VectorContourDocument[],
  selectedPoints: readonly VectorPathPoint[],
  activeDragSession: VectorCornerDragSession | null
) => {
  return getVisibleVectorCornerHandles(
    contours,
    selectedPoints,
    activeDragSession
  );
};

export const getVectorCornerHandleState = ({
  activeDragSession,
  contours,
  dragScope,
  editor,
  hoveredPoint,
  matrix,
  nodeId,
  selectedPoint,
  selectedPoints,
}: {
  activeDragSession: VectorCornerDragSession | null;
  contours: VectorContourDocument[];
  dragScope: VectorCornerDragScope;
  editor: Editor;
  hoveredPoint: VectorPathPoint | null;
  matrix: VectorMatrix2D;
  nodeId: string;
  selectedPoint: VectorPathPoint;
  selectedPoints: readonly VectorPathPoint[];
}) => {
  if (!editor.document.paths.corners.canRoundPoint(nodeId, selectedPoint)) {
    return null;
  }

  const currentRadius = editor.document.paths.corners.getPointRadius(
    nodeId,
    selectedPoint
  );
  const baseGeometry = getVectorCornerWidgetGeometry({
    contours,
    currentRadius,
    matrix,
    point: selectedPoint,
  });
  const geometry =
    dragScope === "active" && activeDragSession?.displayGeometry
      ? getVectorCornerWidgetDisplayGeometry(
          activeDragSession.displayGeometry,
          activeDragSession.displayRadius ?? currentRadius,
          activeDragSession.maxRadius
        )
      : baseGeometry;

  if (!geometry) {
    return null;
  }

  const pathPoint = {
    contourIndex: selectedPoint.contourIndex,
    segmentIndex: selectedPoint.segmentIndex,
  };
  const isHovered = isSamePathPoint(hoveredPoint, pathPoint);
  const adjustsSelectedPoints = shouldAdjustSelectedCornerPoints(
    dragScope,
    selectedPoints
  );
  const cornerControl = editor.document.paths.corners.getPointControl(
    nodeId,
    pathPoint
  );
  const adjustedPoints = adjustsSelectedPoints
    ? getVisibleVectorCornerHandles(contours, selectedPoints, null).points
    : [pathPoint];
  const dragSession = createVectorCornerDragSession({
    adjustedPoints,
    contours,
    displayGeometry: baseGeometry,
    displayRadius: currentRadius,
    maxRadius: adjustsSelectedPoints
      ? editor.document.paths.corners.getStableMax(nodeId)
      : (cornerControl?.maxRadius ?? 0),
    point: pathPoint,
  });

  return {
    currentRadius,
    dragSession,
    geometry,
    isHovered,
    pathPoint,
  };
};

export const createVectorCornerDragController = (
  options: Parameters<typeof createVectorCornerRadiusDragController>[0]
) => {
  return createVectorCornerRadiusDragController(options);
};
