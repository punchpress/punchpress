import type { VectorContourDocument } from "@punchpress/punch-schema";
import type paper from "paper";
import type { Editor } from "../../editor";
import type { VectorSegmentChrome } from "./paper-session-render";
import { getSceneStyles } from "./paper-session-styles";
import type {
  ActivePointDrag,
  HoveredPoint,
  PendingPress,
  PenHoverTarget,
  VectorCornerCurveSegment,
  VectorCornerDragSession,
  VectorEndpointDragTarget,
  VectorMatrix2D,
  VectorPaperSessionInteractionPolicy,
  VectorPaperSessionScene,
  VectorPaperSessionSyncOptions,
  VectorPaperThemeTokens,
  VectorPathPoint,
  VectorPoint2D,
} from "./types";

export const createVectorPaperSessionState = (
  scope: paper.PaperScope,
  resolveThemeTokens?: (canvas: HTMLCanvasElement) => VectorPaperThemeTokens
) => {
  return {
    activeCurvePaths: [] as paper.Path[],
    activeDrag: null as ActivePointDrag | null,
    activeDragSession: null as VectorCornerDragSession | null,
    chrome: [] as VectorSegmentChrome[][],
    contours: [] as VectorContourDocument[],
    cornerCurveSegments: [] as readonly VectorCornerCurveSegment[],
    dragCanvasPoint: null as VectorPoint2D | null,
    endpointDragTarget: null as VectorEndpointDragTarget | null,
    historyMark: null as string | null,
    hoveredCornerHandlePoint: null as VectorPathPoint | null,
    hoveredCurvePath: null as paper.Path | null,
    hoveredPoint: null as HoveredPoint,
    interactionPolicy: {
      canInsertPoint: true,
    } as VectorPaperSessionInteractionPolicy,
    inverseMatrix: null as paper.Matrix | null,
    isGeometryDragging: false,
    isPanning: false,
    localPaths: [] as paper.Path[],
    matrix: null as VectorMatrix2D | null,
    maxedCurvePaths: [] as paper.Path[],
    nodeDragSession: null as ReturnType<
      Editor["selection"]["transform"]["beginDrag"]
    > | null,
    nodeStrokeWidth: 0,
    paths: [] as paper.Path[],
    pendingPress: null as PendingPress | null,
    pendingScene: null as VectorPaperSessionScene | null,
    pendingSyncOptions: null as VectorPaperSessionSyncOptions | null,
    penHover: null as PenHoverTarget,
    previewAnchor: null as paper.Path.Circle | null,
    previewHandleIn: null as paper.Path.Circle | null,
    previewHandleInLine: null as paper.Path | null,
    previewHandleOut: null as paper.Path.Circle | null,
    previewHandleOutLine: null as paper.Path | null,
    previewPath: null as paper.Path | null,
    selectedPoint: null as VectorPathPoint | null,
    selectedPoints: [] as VectorPathPoint[],
    selectionMarquee: null as {
      additive: boolean;
      current: paper.Point;
      origin: paper.Point;
    } | null,
    selectionMarqueePath: null as paper.Path.Rectangle | null,
    styles: getSceneStyles(scope, resolveThemeTokens),
  };
};

export type VectorPaperSessionState = ReturnType<
  typeof createVectorPaperSessionState
>;
