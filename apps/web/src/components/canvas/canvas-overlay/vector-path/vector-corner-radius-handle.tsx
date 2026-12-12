import { type Editor, isSamePathPoint } from "@punchpress/engine";
import {
  createVectorCornerDragSession,
  createVectorCornerRadiusDragController,
  getVectorCornerWidgetDisplayGeometry,
  getVectorCornerWidgetGeometry,
  getVisibleVectorCornerHandles,
  shouldAdjustSelectedCornerPoints,
  type VectorCornerDragScope,
  type VectorCornerDragSession,
  type VectorMatrix2D,
  type VectorPathPoint,
} from "@punchpress/engine/vector-path";
import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  getActiveVectorPathCursorToken,
  getVectorPathCursorToken,
  setActiveCanvasCursorToken,
} from "../../canvas-cursor-policy";
import { attachCanvasGestureEvents } from "../../canvas-gesture-events";
import {
  CANVAS_HANDLE_BUTTON_CLASS,
  CANVAS_HANDLE_DOT_ACTIVE_CLASS,
  CANVAS_HANDLE_DOT_CLASS,
  CANVAS_HANDLE_DOT_WARNING_CLASS,
  CANVAS_HANDLE_WARNING_CLASS,
} from "../visuals/handles";
import { getHostCanvasPoint } from "./vector-path-host";

export interface VectorCornerRadiusHandleProps {
  activeDragSession?: VectorCornerDragSession | null;
  contours: VectorContourDocument[] | null;
  dragScope: VectorCornerDragScope;
  editor: Editor;
  hoveredPoint: VectorPathPoint | null;
  isSelected?: boolean;
  isWarningActive?: boolean;
  matrix: VectorMatrix2D | null;
  nodeId: string | null;
  onDragStateChange?:
    | ((session: VectorCornerDragSession | null) => void)
    | null;
  onHoverChange?: ((point: VectorPathPoint | null) => void) | null;
  selectedPoint: VectorPathPoint | null;
  selectedPoints: readonly VectorPathPoint[];
}

export const VectorCornerRadiusHandle = ({
  activeDragSession = null,
  contours,
  dragScope,
  editor,
  hoveredPoint,
  isSelected = false,
  isWarningActive = false,
  matrix,
  nodeId,
  onDragStateChange,
  onHoverChange,
  selectedPoint,
  selectedPoints,
}: VectorCornerRadiusHandleProps) => {
  if (!(contours && matrix && nodeId && selectedPoint)) {
    return null;
  }

  if (!editor.canRoundPathPoint(nodeId, selectedPoint)) {
    return null;
  }

  const currentRadius = editor.getPathPointCornerRadius(nodeId, selectedPoint);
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

  const cursorToken = getVectorPathCursorToken("point");
  const activeCursorToken =
    getActiveVectorPathCursorToken("point") || cursorToken;
  const pathPoint = {
    contourIndex: selectedPoint.contourIndex,
    segmentIndex: selectedPoint.segmentIndex,
  };
  const isHovered = isSamePathPoint(hoveredPoint, pathPoint);
  const adjustsSelectedPoints = shouldAdjustSelectedCornerPoints(
    dragScope,
    selectedPoints
  );
  const cornerControl = editor.getPathPointCornerControl(nodeId, pathPoint);
  const adjustedPoints = adjustsSelectedPoints
    ? getVisibleVectorCornerHandles(contours, selectedPoints, null).points
    : [pathPoint];
  const dragSession = createVectorCornerDragSession({
    adjustedPoints,
    contours,
    displayGeometry: baseGeometry,
    displayRadius: currentRadius,
    maxRadius: adjustsSelectedPoints
      ? editor.getPathCornerRadiusStableMax(nodeId)
      : (cornerControl?.maxRadius ?? 0),
    point: pathPoint,
  });

  const startHandleInteraction = (
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    if (
      event.currentTarget instanceof Element &&
      typeof event.pointerId === "number" &&
      "setPointerCapture" in event.currentTarget
    ) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    const controller = createVectorCornerRadiusDragController({
      contours,
      dragScope,
      dragSession,
      dragStartClientPoint: { x: event.clientX, y: event.clientY },
      dragStartGeometry: geometry,
      dragStartPoint: getHostCanvasPoint(
        editor,
        event.clientX,
        event.clientY
      ) || { x: 0, y: 0 },
      dragStartRadius: currentRadius,
      editor,
      nodeId,
      onActiveCursorChange: (active) => {
        setActiveCanvasCursorToken(
          editor.hostRef,
          active ? activeCursorToken : null
        );
      },
      onDragStateChange,
      pathPoint,
      selectedPoints,
    });

    attachCanvasGestureEvents({
      onCancel: () => controller.finish(true),
      onFinish: () => controller.finish(false),
      onMove: (moveEvent: { clientX: number; clientY: number }) => {
        controller.handleMove(
          { x: moveEvent.clientX, y: moveEvent.clientY },
          getHostCanvasPoint(editor, moveEvent.clientX, moveEvent.clientY) || {
            x: 0,
            y: 0,
          }
        );
      },
      pointerId: event.pointerId,
    });
  };

  return (
    <button
      aria-label="Adjust corner radius"
      className={`${CANVAS_HANDLE_BUTTON_CLASS} ${isWarningActive ? CANVAS_HANDLE_WARNING_CLASS : ""}`}
      data-canvas-cursor={cursorToken || undefined}
      data-selected={isSelected ? "true" : undefined}
      data-testid="path-corner-radius-handle"
      onBlur={() => {
        if (isSamePathPoint(hoveredPoint, pathPoint)) {
          onHoverChange?.(null);
        }
      }}
      onFocus={() => {
        onHoverChange?.(pathPoint);
      }}
      onPointerDown={startHandleInteraction}
      onPointerEnter={() => {
        onHoverChange?.(pathPoint);
      }}
      onPointerLeave={() => {
        if (isSamePathPoint(hoveredPoint, pathPoint)) {
          onHoverChange?.(null);
        }
      }}
      style={{
        left: `${geometry.center.x}px`,
        top: `${geometry.center.y}px`,
        touchAction: "none",
        transform: "translate(-50%, -50%)",
      }}
      type="button"
    >
      <span
        aria-hidden="true"
        className={`${CANVAS_HANDLE_DOT_CLASS} ${isHovered || isSelected ? CANVAS_HANDLE_DOT_ACTIVE_CLASS : ""} ${isWarningActive ? CANVAS_HANDLE_DOT_WARNING_CLASS : ""}`}
      />
    </button>
  );
};

export interface VectorCornerRadiusHandlesProps {
  activeDragSession: VectorCornerDragSession | null;
  contours: VectorContourDocument[] | null;
  editor: Editor;
  hoveredPoint: VectorPathPoint | null;
  matrix: VectorMatrix2D | null;
  nodeId: string | null;
  onDragStateChange?:
    | ((session: VectorCornerDragSession | null) => void)
    | null;
  onHoverChange?: ((point: VectorPathPoint | null) => void) | null;
  selectedPoints: readonly VectorPathPoint[];
}

export const VectorCornerRadiusHandles = ({
  activeDragSession,
  contours,
  editor,
  hoveredPoint,
  matrix,
  nodeId,
  onDragStateChange,
  onHoverChange,
  selectedPoints,
}: VectorCornerRadiusHandlesProps) => {
  if (!(contours && matrix && nodeId)) {
    return null;
  }

  const visibleHandles = getVisibleVectorCornerHandles(
    contours,
    selectedPoints || [],
    activeDragSession
  );
  const visibleHandlePoints = visibleHandles.points;

  if (visibleHandlePoints.length === 0) {
    return null;
  }

  return visibleHandlePoints.map((point) => {
    const isSelected = (selectedPoints || []).some((selectedPoint) => {
      return isSamePathPoint(selectedPoint, point);
    });

    return (
      <VectorCornerRadiusHandle
        activeDragSession={activeDragSession}
        contours={contours}
        dragScope={visibleHandles.dragScope}
        editor={editor}
        hoveredPoint={hoveredPoint}
        isSelected={isSelected}
        isWarningActive={Boolean(activeDragSession?.isAtMax)}
        key={`${point.contourIndex}:${point.segmentIndex}`}
        matrix={matrix}
        nodeId={nodeId}
        onDragStateChange={onDragStateChange}
        onHoverChange={onHoverChange}
        selectedPoint={point}
        selectedPoints={selectedPoints || []}
      />
    );
  });
};
