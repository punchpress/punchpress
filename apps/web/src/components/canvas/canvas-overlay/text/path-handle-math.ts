import {
  projectTextPathPoint,
  type TextPathBounds,
  type TextPathMatrix,
  type TextPathPoint,
} from "./path-geometry";
import {
  ARCH_HANDLE_SCREEN_GAP,
  BEND_HANDLE_ICON_SIZE,
  BEND_HANDLE_SCREEN_GAP,
  getScreenOffsetFromGap,
  getWavePairOffset,
  POSITION_HANDLE_ICON_SIZE,
  POSITION_HANDLE_SCREEN_GAP,
  WAVE_HANDLE_SCREEN_GAP,
} from "./path-handle-scale";

export {
  BEND_HANDLE_ICON_SIZE,
  getBoundsCenter,
  getProjectedUnitVector,
  getProjectedVectorAngleDeg,
  getScaledIconSize,
  getTextPathCanvasPoint,
  getTextPathHandleOffsetScale,
  getTextPathHandleVisualScale,
  POSITION_HANDLE_ICON_SIZE,
} from "./path-handle-scale";

export interface TextPathGuideHandle {
  key: string;
  point: TextPathPoint;
  role: string;
}

export interface TextPathGuideData {
  activePathD?: string;
  bounds?: TextPathBounds | null;
  center?: TextPathPoint;
  handleAnchorPoint?: TextPathPoint;
  handles: TextPathGuideHandle[];
  kind: string;
  pathD: string;
  radius?: number;
  topHandleOffsetY?: number;
}

export const isVerticalWarpHandle = (handle: TextPathGuideHandle) =>
  handle.role === "bend" ||
  handle.role === "amplitude" ||
  handle.role === "slant";

const offsetProjectedPoint = (
  matrix: TextPathMatrix,
  point: TextPathPoint | null,
  localVector: TextPathPoint,
  screenDistance: number
): TextPathPoint | null => {
  const projectedPoint = projectTextPathPoint(matrix, point);

  if (!(projectedPoint && Number.isFinite(screenDistance))) {
    return projectedPoint;
  }

  const projectedVector = {
    x: matrix.a * localVector.x + matrix.c * localVector.y,
    y: matrix.b * localVector.x + matrix.d * localVector.y,
  };
  const vectorLength = Math.hypot(projectedVector.x, projectedVector.y);

  if (vectorLength <= 0.001) {
    return projectedPoint;
  }

  return {
    x: projectedPoint.x + (projectedVector.x / vectorLength) * screenDistance,
    y: projectedPoint.y + (projectedVector.y / vectorLength) * screenDistance,
  };
};

const offsetScreenPoint = (
  matrix: TextPathMatrix,
  point: TextPathPoint | null,
  localVector: TextPathPoint,
  screenDistance: number
): TextPathPoint | null => {
  if (!(point && Number.isFinite(screenDistance))) {
    return point;
  }

  const projectedVector = {
    x: matrix.a * localVector.x + matrix.c * localVector.y,
    y: matrix.b * localVector.x + matrix.d * localVector.y,
  };
  const vectorLength = Math.hypot(projectedVector.x, projectedVector.y);

  if (vectorLength <= 0.001) {
    return point;
  }

  return {
    x: point.x + (projectedVector.x / vectorLength) * screenDistance,
    y: point.y + (projectedVector.y / vectorLength) * screenDistance,
  };
};

export const getCirclePathHandlePoint = (
  guide: TextPathGuideData,
  handle: TextPathGuideHandle
): TextPathPoint | null => {
  if (!(
    guide.kind === "circle" &&
    guide.center &&
    typeof guide.radius === "number" &&
    handle.point
  )) {
    return handle.point || null;
  }

  const radialVector = {
    x: handle.point.x - guide.center.x,
    y: handle.point.y - guide.center.y,
  };
  const radialLength = Math.hypot(radialVector.x, radialVector.y);

  if (radialLength <= 0.001) {
    return handle.point;
  }

  return {
    x: guide.center.x + (radialVector.x / radialLength) * guide.radius,
    y: guide.center.y + (radialVector.y / radialLength) * guide.radius,
  };
};

export const getTextPathHandlePoint = ({
  guide,
  handle,
  matrix,
  offsetScale,
  renderCenter,
  scale,
}: {
  guide: TextPathGuideData;
  handle: TextPathGuideHandle;
  matrix: TextPathMatrix;
  offsetScale: number;
  renderCenter: TextPathPoint | null;
  scale: number;
}): TextPathPoint | null => {
  if (handle.role === "bend") {
    return offsetProjectedPoint(
      matrix,
      handle.point,
      { x: 0, y: -1 },
      getScreenOffsetFromGap(
        BEND_HANDLE_ICON_SIZE,
        scale,
        ARCH_HANDLE_SCREEN_GAP,
        offsetScale
      )
    );
  }

  if (guide.kind === "wave" && guide.handleAnchorPoint) {
    const anchoredPoint = offsetProjectedPoint(
      matrix,
      guide.handleAnchorPoint,
      { x: 0, y: -1 },
      getScreenOffsetFromGap(
        BEND_HANDLE_ICON_SIZE,
        scale,
        WAVE_HANDLE_SCREEN_GAP,
        offsetScale
      )
    );

    return offsetScreenPoint(
      matrix,
      anchoredPoint,
      { x: 1, y: 0 },
      handle.role === "amplitude"
        ? getWavePairOffset(scale, offsetScale)
        : -getWavePairOffset(scale, offsetScale)
    );
  }

  if (
    guide.kind === "slant" &&
    renderCenter &&
    typeof guide.topHandleOffsetY === "number" &&
    Number.isFinite(guide.topHandleOffsetY)
  ) {
    return offsetProjectedPoint(
      matrix,
      {
        x: renderCenter.x,
        y: renderCenter.y + guide.topHandleOffsetY,
      },
      { x: 0, y: -1 },
      getScreenOffsetFromGap(
        BEND_HANDLE_ICON_SIZE,
        scale,
        BEND_HANDLE_SCREEN_GAP,
        offsetScale
      )
    );
  }

  if (guide.kind === "circle" && guide.center && handle.role === "position") {
    const circlePathPoint = getCirclePathHandlePoint(guide, handle);
    if (!circlePathPoint) {
      return null;
    }

    return offsetProjectedPoint(
      matrix,
      circlePathPoint,
      {
        x: guide.center.x - circlePathPoint.x,
        y: guide.center.y - circlePathPoint.y,
      },
      getScreenOffsetFromGap(
        POSITION_HANDLE_ICON_SIZE,
        scale,
        POSITION_HANDLE_SCREEN_GAP,
        offsetScale
      )
    );
  }

  return projectTextPathPoint(matrix, handle.point);
};
