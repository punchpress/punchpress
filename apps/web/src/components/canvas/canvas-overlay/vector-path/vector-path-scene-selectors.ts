import type { Editor } from "@punchpress/engine";
import type {
  PenHoverTarget,
  PenPreviewState,
  VectorCornerCurveSegment,
  VectorCornerDragSession,
  VectorMatrix2D,
  VectorPaperSessionScene,
  VectorPathHostMetrics,
  VectorPathPoint,
  VectorPoint2D,
} from "@punchpress/engine/vector-path";
import type { NodeDocument } from "@punchpress/punch-schema";
import { projectVectorPathOverlay } from "@/editor-react/vector-path-bridge";
import { getNodeHostMatrix } from "../visuals/node-path-preview";
import { getHostCanvasPoint } from "./vector-path-host";

const getVectorPathHostMetrics = (
  editor: Editor
): VectorPathHostMetrics | null => {
  const host = editor.hostRef;
  const viewer = editor.viewerRef;

  if (!(host && viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const scrollLeft = viewer.getScrollLeft?.();
  const scrollTop = viewer.getScrollTop?.();

  if (!(Number.isFinite(scrollLeft) && Number.isFinite(scrollTop))) {
    return null;
  }

  return {
    height: host.clientHeight,
    scrollLeft,
    scrollTop,
    width: host.clientWidth,
  };
};

export type VectorPathOverlayState = ReturnType<
  Editor["nodes"]["getVectorPathOverlayState"]
>;

export interface MultiVectorPathOverlayEntry {
  bounds: {
    maxX: number;
    maxY: number;
    minX: number;
    minY: number;
  };
  node: NodeDocument;
  scene: VectorPaperSessionScene;
}

const getVectorPathOverlayScene = ({
  activeDragSession,
  editablePathSession,
  hoveredCornerHandlePoint,
  isPanning,
  isPathEditing,
  matrix,
  metrics,
  node,
  penHover,
  penPreview,
}: {
  activeDragSession: VectorCornerDragSession | null;
  editablePathSession: NonNullable<
    ReturnType<Editor["nodes"]["getEditablePathSession"]>
  > | null;
  hoveredCornerHandlePoint: VectorPathPoint | null;
  isPanning: boolean;
  isPathEditing: boolean;
  matrix: VectorMatrix2D | null;
  metrics: { height: number; width: number } | null;
  node: NodeDocument | null;
  penHover: PenHoverTarget;
  penPreview: PenPreviewState | null;
}): VectorPaperSessionScene | null => {
  if (!(editablePathSession && isPathEditing && node && matrix && metrics)) {
    return null;
  }

  return {
    activeDragSession,
    contours: editablePathSession.contours,
    cornerCurveSegments:
      (editablePathSession.cornerCurveSegments as
        | readonly VectorCornerCurveSegment[]
        | undefined) || [],
    hoveredCornerHandlePoint: isPanning ? null : hoveredCornerHandlePoint,
    interactionPolicy: editablePathSession.interactionPolicy,
    isPanning,
    matrix,
    metrics,
    nodeStrokeWidth: editablePathSession.contours.reduce(
      (maxStrokeWidth, contour) => {
        const strokeWidth =
          "strokeWidth" in contour && typeof contour.strokeWidth === "number"
            ? contour.strokeWidth
            : 0;
        return Math.max(maxStrokeWidth, strokeWidth);
      },
      0
    ),
    penHover,
    penPreview,
    selectedPoint: editablePathSession.selectedPoint,
    selectedPoints: editablePathSession.selectedPoints,
  };
};

export const getVectorPathOverlayRenderState = ({
  activeDragSession,
  activeTool,
  editor,
  hoveredCornerHandlePoint,
  overlayState,
  penDirectSelectionModifierPressed,
  spacePressed,
}: {
  activeDragSession: VectorCornerDragSession | null;
  activeTool: string;
  editor: Editor;
  hoveredCornerHandlePoint: VectorPathPoint | null;
  overlayState: VectorPathOverlayState;
  penDirectSelectionModifierPressed: boolean;
  spacePressed: boolean;
}) => {
  const nodeId = overlayState?.node.id || null;
  const isPathEditing = Boolean(overlayState?.isPathEditing);
  const isPanning = spacePressed || activeTool === "hand";
  const isPenToolActive = activeTool === "pen";
  const isPenDirectSelectionMode =
    isPenToolActive && penDirectSelectionModifierPressed;
  const editablePathSession = overlayState?.editablePathSession || null;
  const geometry = overlayState?.geometry || null;
  const node = overlayState?.node || null;
  const penHover = overlayState?.penHover || null;
  const rawPenPreview = overlayState?.penPreview || null;
  const penPreview: PenPreviewState | null =
    rawPenPreview && rawPenPreview.kind === "segment"
      ? { ...rawPenPreview, kind: "segment" }
      : null;
  const previewDelta = overlayState?.previewDelta || null;
  const metrics = overlayState ? getVectorPathHostMetrics(editor) : null;
  const { matrix, transformTargetStyle } = projectVectorPathOverlay({
    geometry,
    isPathEditing,
    metrics,
    node,
    previewDelta,
    zoom: editor.viewport.zoom,
  });
  const scene = getVectorPathOverlayScene({
    activeDragSession,
    editablePathSession,
    hoveredCornerHandlePoint,
    isPanning,
    isPathEditing,
    matrix,
    metrics,
    node,
    penHover,
    penPreview,
  });

  return {
    isPanning,
    isPathEditing,
    isPenDirectSelectionMode,
    isPenToolActive,
    node,
    nodeId,
    scene,
    transformTargetStyle,
  };
};

export const getNodeMultiPathScene = ({
  activeTool,
  editor,
  nodeId,
  spacePressed,
}: {
  activeTool: string;
  editor: Editor;
  nodeId: string;
  spacePressed: boolean;
}): MultiVectorPathOverlayEntry | null => {
  const editablePathSession = editor.nodes.getEditablePathSession(nodeId);

  if (editablePathSession?.backend !== "vector-path") {
    return null;
  }

  const node = editor.nodes.get(editablePathSession.nodeId);

  if (!(node && editor.nodes.isEffectivelyVisible(node.id))) {
    return null;
  }

  const geometry = editor.nodes.getGeometry(node.id);

  if (!geometry?.bbox) {
    return null;
  }

  const metrics = getVectorPathHostMetrics(editor);
  const matrix = getNodeHostMatrix(editor, node, geometry.bbox);
  const scene = getVectorPathOverlayScene({
    activeDragSession: null,
    editablePathSession,
    hoveredCornerHandlePoint: null,
    isPanning: spacePressed || activeTool === "hand",
    isPathEditing: true,
    matrix,
    metrics,
    node,
    penHover: null,
    penPreview: null,
  });

  if (!scene) {
    return null;
  }

  return {
    bounds: editor.nodes.getRenderFrame(node.id)?.bounds || geometry.bbox,
    node,
    scene,
  };
};

const isPointInBounds = (
  bounds: MultiVectorPathOverlayEntry["bounds"],
  point: VectorPoint2D
) => {
  return (
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.y >= bounds.minY &&
    point.y <= bounds.maxY
  );
};

export const getActiveMultiPathNodeId = (
  editor: Editor,
  overlayStates: readonly MultiVectorPathOverlayEntry[],
  clientPoint: VectorPoint2D | null
) => {
  const canvasPoint = clientPoint
    ? getHostCanvasPoint(editor, clientPoint.x, clientPoint.y)
    : null;

  if (!canvasPoint) {
    return null;
  }

  return (
    [...overlayStates].reverse().find((overlayState) => {
      return (
        editor.nodes.hitTestPoint(overlayState.node.id, canvasPoint) ||
        isPointInBounds(overlayState.bounds, canvasPoint)
      );
    })?.node.id || null
  );
};
