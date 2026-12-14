import type { Editor } from "@punchpress/engine";
import { useState } from "react";
import { SwapIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { getTextPathHandleCursorToken } from "../../canvas-cursor-policy";
import {
  CANVAS_HANDLE_BUTTON_CLASS,
  CANVAS_HANDLE_ICON_CLASS,
} from "../visuals/handles";
import type { TextPathBounds, TextPathMatrix } from "./path-geometry";
import {
  type SpringState,
  startTextPathHandleInteraction,
} from "./path-guide-interactions";
import {
  BEND_HANDLE_ICON_SIZE,
  getBoundsCenter,
  getCirclePathHandlePoint,
  getProjectedUnitVector,
  getProjectedVectorAngleDeg,
  getScaledIconSize,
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
const SPRING_TRANSITION = "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)";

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

export const TextPathHandles = ({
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
  const handleVisualScale = getTextPathHandleVisualScale(editor.viewport.zoom);
  const handleOffsetScale = getTextPathHandleOffsetScale(editor.viewport.zoom);
  const localXAxisUnit = getProjectedUnitVector(matrix, { x: 1, y: 0 });
  const localYAxisUnit = getProjectedUnitVector(matrix, { x: 0, y: 1 });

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
          startTextPathHandleInteraction({
            cursorToken,
            editor,
            event,
            guide,
            handle,
            localXAxisUnit,
            localYAxisUnit,
            nodeId,
            setSpringState,
          });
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
