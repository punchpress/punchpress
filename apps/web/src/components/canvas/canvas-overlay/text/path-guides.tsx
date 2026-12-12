import type { Editor } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useState,
} from "react";
import { SwapIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorSurfaceValue } from "../../../../editor-react/use-editor-surface-value";
import {
  getActiveTextPathHandleCursorToken,
  getTextPathHandleCursorToken,
  setActiveCanvasCursorToken,
} from "../../canvas-cursor-policy";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../../canvas-gesture-events";
import { CanvasGuide } from "../visuals/guide";
import {
  CANVAS_HANDLE_BUTTON_CLASS,
  CANVAS_HANDLE_ICON_CLASS,
} from "../visuals/handles";
import {
  getTextPathGuideMatrix,
  getTextPathHostMetrics,
  getTextPathTransformTargetStyle,
  type TextPathBounds,
  type TextPathMatrix,
} from "./path-geometry";
import {
  BEND_HANDLE_ICON_SIZE,
  getBoundsCenter,
  getCirclePathHandlePoint,
  getProjectedUnitVector,
  getProjectedVectorAngleDeg,
  getScaledIconSize,
  getTextPathCanvasPoint,
  getTextPathHandleOffsetScale,
  getTextPathHandlePoint,
  getTextPathHandleVisualScale,
  isVerticalWarpHandle,
  POSITION_HANDLE_ICON_SIZE,
  type TextPathGuideData,
  type TextPathGuideHandle,
} from "./path-handle-math";

const INLINE_WARP_HANDLE_ICON_CLASS = CANVAS_HANDLE_ICON_CLASS;
const POSITION_HANDLE_ICON_CLASS = INLINE_WARP_HANDLE_ICON_CLASS;
const SPRING_MAX_OFFSET = 5;
const SPRING_DAMPING = 0.15;
const SPRING_TRANSITION = "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)";

type TextPathOverlayState = NonNullable<
  ReturnType<Editor["getTextPathOverlayState"]>
>;

interface SpringState {
  dx: number;
  dy: number;
  key: string;
}

const TextPathHandleIcon = ({
  className,
  iconSize,
  rotationDeg = 0,
  scale = 1,
}: {
  className: string;
  iconSize: number;
  rotationDeg?: number;
  scale?: number;
}) => {
  const scaledIconSize = getScaledIconSize(iconSize, scale);

  return (
    <span
      aria-hidden="true"
      className={className}
      style={{
        height: `${scaledIconSize}px`,
        width: `${scaledIconSize}px`,
      }}
    >
      <span
        className="flex items-center justify-center"
        style={{ transform: `rotate(${rotationDeg}deg)` }}
      >
        <Icon
          color="currentColor"
          icon={SwapIcon}
          size={scaledIconSize}
          strokeWidth={1.9}
        />
      </span>
    </span>
  );
};

const getTextPathHandleIcon = ({
  guide,
  handle,
  iconRotationDeg,
  localXAxisRotationDeg,
  matrix,
  scale,
}: {
  guide: TextPathGuideData;
  handle: TextPathGuideHandle;
  iconRotationDeg: number;
  localXAxisRotationDeg: number;
  matrix: TextPathMatrix;
  scale: number;
}) => {
  if (isVerticalWarpHandle(handle)) {
    return (
      <TextPathHandleIcon
        className={INLINE_WARP_HANDLE_ICON_CLASS}
        iconSize={BEND_HANDLE_ICON_SIZE}
        rotationDeg={localXAxisRotationDeg - 90}
        scale={scale}
      />
    );
  }

  if (guide.kind === "circle" && guide.center && handle.role === "position") {
    const circlePathPoint = getCirclePathHandlePoint(guide, handle);
    const pointRotationDeg = circlePathPoint
      ? getProjectedVectorAngleDeg(matrix, {
          x: circlePathPoint.x - guide.center.x,
          y: circlePathPoint.y - guide.center.y,
        })
      : 0;

    return (
      <TextPathHandleIcon
        className={POSITION_HANDLE_ICON_CLASS}
        iconSize={POSITION_HANDLE_ICON_SIZE}
        rotationDeg={pointRotationDeg + 90}
        scale={scale}
      />
    );
  }

  return (
    <TextPathHandleIcon
      className={INLINE_WARP_HANDLE_ICON_CLASS}
      iconSize={POSITION_HANDLE_ICON_SIZE}
      rotationDeg={iconRotationDeg}
      scale={scale}
    />
  );
};

const getTextPathGuideRenderState = (
  editor: Editor,
  overlayState: TextPathOverlayState | null,
  isPathEditing: boolean
) => {
  const metrics = overlayState ? getTextPathHostMetrics(editor) : null;
  const geometry = overlayState?.geometry || null;
  const node = overlayState?.node || null;
  const previewDelta = overlayState?.previewDelta || null;
  const transformTargetStyle =
    geometry && node && isPathEditing
      ? getTextPathTransformTargetStyle(
          editor,
          node,
          geometry,
          previewDelta,
          true
        )
      : null;
  const matrix =
    geometry && metrics && node
      ? getTextPathGuideMatrix(
          node,
          geometry,
          metrics,
          editor.zoom,
          previewDelta
        )
      : null;
  const guide =
    (geometry?.guide as TextPathGuideData | null | undefined) || null;
  const matrixTransform = matrix
    ? `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`
    : null;

  return {
    geometry,
    guide,
    matrix,
    matrixTransform,
    metrics,
    node,
    transformTargetStyle,
  };
};

const TextPathHandles = ({
  bbox,
  editor,
  guide,
  isPathEditing,
  matrix,
  nodeId,
}: {
  bbox: TextPathBounds | null;
  editor: Editor;
  guide: TextPathGuideData | null;
  isPathEditing: boolean;
  matrix: TextPathMatrix | null;
  nodeId: string | null;
}) => {
  const [springState, setSpringState] = useState<SpringState | null>(null);

  if (!(
    guide &&
    matrix &&
    nodeId &&
    (isPathEditing || guide.kind !== "circle")
  )) {
    return null;
  }

  const renderCenter = getBoundsCenter(bbox);
  const localXAxisRotationDeg = getProjectedVectorAngleDeg(matrix, {
    x: 1,
    y: 0,
  });
  const handleVisualScale = getTextPathHandleVisualScale(editor.zoom);
  const handleOffsetScale = getTextPathHandleOffsetScale(editor.zoom);
  const localXAxisUnit = getProjectedUnitVector(matrix, { x: 1, y: 0 });
  const localYAxisUnit = getProjectedUnitVector(matrix, { x: 0, y: 1 });

  const startHandleInteraction = (
    event: ReactPointerEvent<HTMLButtonElement>,
    handle: TextPathGuideHandle,
    cursorToken: string | null
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const session = editor.beginTextPathEdit({
      mode: handle.role as NonNullable<
        Parameters<Editor["beginTextPathEdit"]>[0]
      >["mode"],
      nodeId,
      pointerCanvas: getTextPathCanvasPoint(
        editor,
        event.clientX,
        event.clientY
      ),
    });

    if (!session) {
      return;
    }

    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const historyMark = editor.markHistoryStep(
      guide.kind === "circle" && handle.role === "position"
        ? "move text on path"
        : "adjust text warp"
    );

    editor.beginTextPathPositioningInteraction();
    setActiveCanvasCursorToken(
      editor.hostRef,
      getActiveTextPathHandleCursorToken(handle.role) || cursorToken
    );

    const handlePointerMove = (moveEvent: GesturePointer) => {
      editor.updateTextPathEdit(session, {
        pointerCanvas: getTextPathCanvasPoint(
          editor,
          moveEvent.clientX,
          moveEvent.clientY
        ),
        shiftKey: moveEvent.shiftKey,
      });

      const springDisabled =
        guide.kind === "circle" ||
        (guide.kind === "wave" && handle.role === "amplitude") ||
        (guide.kind === "arch" && handle.role === "bend");

      if (!springDisabled) {
        const springAxis = isVerticalWarpHandle(handle)
          ? localYAxisUnit
          : localXAxisUnit;
        const pointerDelta = {
          x: moveEvent.clientX - startClientX,
          y: moveEvent.clientY - startClientY,
        };
        const raw = springAxis
          ? pointerDelta.x * springAxis.x + pointerDelta.y * springAxis.y
          : 0;
        const clamped = Math.max(
          -SPRING_MAX_OFFSET,
          Math.min(SPRING_MAX_OFFSET, raw * SPRING_DAMPING)
        );

        setSpringState({
          dx: (springAxis?.x || 0) * clamped,
          dy: (springAxis?.y || 0) * clamped,
          key: handle.key,
        });
      }
    };

    const finishEdit = (cancel: boolean) => {
      editor.endTextPathPositioningInteraction();
      setActiveCanvasCursorToken(editor.hostRef, null);
      if (cancel) {
        editor.cancelGesture(historyMark);
      } else {
        editor.commitHistoryStep(historyMark);
      }
      setSpringState(null);
    };

    attachCanvasGestureEvents({
      onCancel: () => finishEdit(true),
      onFinish: () => finishEdit(false),
      onMove: handlePointerMove,
      pointerId: event.pointerId,
    });
  };

  return guide.handles.map((handle) => {
    const isInlineWarpHandle = guide.kind !== "circle";
    const cursorToken = getTextPathHandleCursorToken(handle.role);
    const point = getTextPathHandlePoint({
      guide,
      handle,
      matrix,
      offsetScale: handleOffsetScale,
      renderCenter,
      scale: handleVisualScale,
    });

    if (!point) {
      return null;
    }

    const icon = getTextPathHandleIcon({
      guide,
      handle,
      iconRotationDeg: localXAxisRotationDeg,
      localXAxisRotationDeg,
      matrix,
      scale: handleVisualScale,
    });

    const isSpringActive = springState?.key === handle.key;
    const springDx = isSpringActive ? springState.dx : 0;
    const springDy = isSpringActive ? springState.dy : 0;

    return (
      <button
        className={`${CANVAS_HANDLE_BUTTON_CLASS} ${
          isInlineWarpHandle ? "" : "h-4 w-4"
        }`}
        data-canvas-cursor={cursorToken || undefined}
        data-testid={`text-path-handle-${handle.key}`}
        key={handle.key}
        onPointerDown={(event) => {
          startHandleInteraction(event, handle, cursorToken);
        }}
        style={{
          left: `${point.x}px`,
          top: `${point.y}px`,
          touchAction: "none",
          transform: `translate(-50%, -50%) translate(${springDx}px, ${springDy}px)`,
          transition: isSpringActive ? "none" : SPRING_TRANSITION,
        }}
        type="button"
      >
        {icon}
      </button>
    );
  });
};

export const CanvasTextPathGuides = ({
  viewportRevision,
}: {
  viewportRevision: number;
}) => {
  const editor = useEditor();
  const overlayState = useEditorSurfaceValue((activeEditor) =>
    activeEditor.getTextPathOverlayState()
  );
  const nodeId = overlayState?.node.id || null;
  const isPathEditing = Boolean(overlayState?.isPathEditing);

  const registerTransformTarget = useCallback(
    (element: HTMLDivElement | null) => {
      if (!(nodeId && isPathEditing && element)) {
        return;
      }

      editor.registerNodeTransformElement(nodeId, element);
      editor.onViewportChange?.();

      return () => {
        if (editor.getNodeTransformElement(nodeId) === element) {
          editor.registerNodeTransformElement(nodeId, null);
          editor.onViewportChange?.();
        }
      };
    },
    [editor, isPathEditing, nodeId]
  );

  if (!overlayState) {
    return null;
  }

  const isSelectionRotating = overlayState.isSelectionRotating;
  const isTextPathPositioning = overlayState.isTextPathPositioning;
  const {
    geometry,
    guide,
    matrix,
    matrixTransform,
    metrics,
    node,
    transformTargetStyle,
  } = getTextPathGuideRenderState(editor, overlayState, isPathEditing);
  const shouldRenderGuide = Boolean(
    !isSelectionRotating &&
    guide &&
    metrics &&
    matrixTransform &&
    (isPathEditing || isTextPathPositioning || guide.kind === "circle")
  );
  const startCirclePathEditing = (event: ReactPointerEvent<SVGPathElement>) => {
    if (!(guide?.kind === "circle" && !isPathEditing && node)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (editor.startPathEditing(node.id)) {
      editor.setActiveTool("node");
    }
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20"
      data-viewport-revision={viewportRevision}
    >
      {isPathEditing && transformTargetStyle && node ? (
        <div
          className="canvas-text-path-target pointer-events-none absolute"
          data-node-id={node.id}
          ref={registerTransformTarget}
          style={transformTargetStyle}
        />
      ) : null}

      {shouldRenderGuide && guide && metrics && matrixTransform ? (
        <CanvasGuide
          activePathD={guide.activePathD ?? ""}
          height={metrics.height}
          isEditing={isPathEditing}
          onActivePathPointerDown={
            guide.kind === "circle" && !isPathEditing
              ? startCirclePathEditing
              : undefined
          }
          pathD={guide.pathD}
          transform={matrixTransform}
          width={metrics.width}
        />
      ) : null}

      <TextPathHandles
        bbox={geometry?.bbox || null}
        editor={editor}
        guide={guide}
        isPathEditing={isPathEditing}
        matrix={matrix}
        nodeId={node?.id || null}
      />
    </div>
  );
};
