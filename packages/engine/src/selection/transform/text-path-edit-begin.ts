import type { Editor } from "../../editor";
import type { Point } from "../../nodes/primitives/geometry-types";
import {
  getLocalPointFromTransformFrame,
  getWorldPointFromTransformFrame,
} from "../../nodes/primitives/rotation";
import { getCirclePointAngleDeg } from "../../nodes/text/text-path";
import { estimateBounds } from "../../nodes/text/warp-layout";
import { getEditableGuideState } from "./text-path-edit-helpers";
import type {
  EditableTextGuideState,
  TextPathEditMode,
  TextPathEditSession,
} from "./transform-session-types";

const getSessionLocalPoint = (
  guideState: EditableTextGuideState,
  pointerCanvas: Point | null | undefined
) => {
  return pointerCanvas
    ? getLocalPointFromTransformFrame(guideState.transformFrame, pointerCanvas)
    : null;
};

const getCirclePointerAngle = (
  editor: Editor,
  nodeId: string,
  pointerCanvas: Point | null | undefined
) => {
  const circleState = getEditableGuideState(editor, nodeId);
  if (!(
    circleState?.guide.kind === "circle" &&
    circleState.guide.center &&
    pointerCanvas
  )) {
    return null;
  }
  const localPoint = getLocalPointFromTransformFrame(
    circleState.transformFrame,
    pointerCanvas
  );
  return getCirclePointAngleDeg(
    { center: circleState.guide.center },
    localPoint
  );
};

const beginCirclePositionEdit = (
  editor: Editor,
  guideState: EditableTextGuideState,
  nodeId: string,
  pointerCanvas: Point | null | undefined
): TextPathEditSession | null => {
  if (
    guideState.guide.kind !== "circle" ||
    !guideState.guide.center ||
    guideState.guide.centerAngleDeg === undefined
  ) {
    return null;
  }

  const pointerAngleDeg = getCirclePointerAngle(editor, nodeId, pointerCanvas);

  if (pointerAngleDeg === null || !Number.isFinite(pointerAngleDeg)) {
    return null;
  }

  return {
    angleOffsetDeg: guideState.guide.centerAngleDeg - pointerAngleDeg,
    guideCenterWorld: getWorldPointFromTransformFrame(
      guideState.transformFrame,
      guideState.guide.center
    ),
    mode: "position",
    nodeId,
    transformFrame: guideState.transformFrame,
  };
};

const beginArchBendEdit = (
  guideState: EditableTextGuideState,
  nodeId: string,
  pointerCanvas: Point | null | undefined
): TextPathEditSession | null => {
  if (guideState.node.warp.kind !== "arch") {
    return null;
  }

  const localPoint = getSessionLocalPoint(guideState, pointerCanvas);

  if (!localPoint) {
    return null;
  }

  return {
    bendScale:
      guideState.guide.kind === "arch" && guideState.guide.bendScale
        ? guideState.guide.bendScale
        : Math.max(estimateBounds(guideState.node).height / 2, 1),
    mode: "bend",
    nodeId,
    pinnedRenderCenterWorld: guideState.transformFrame.worldCenter,
    startBend: guideState.node.warp.bend,
    startLocalY: localPoint.y,
    transformFrame: guideState.transformFrame,
  };
};

const beginWaveAmplitudeEdit = (
  guideState: EditableTextGuideState,
  nodeId: string,
  pointerCanvas: Point | null | undefined
): TextPathEditSession | null => {
  if (guideState.node.warp.kind !== "wave") {
    return null;
  }

  const localPoint = getSessionLocalPoint(guideState, pointerCanvas);

  if (!localPoint) {
    return null;
  }

  return {
    mode: "amplitude",
    nodeId,
    pinnedRenderCenterWorld: guideState.transformFrame.worldCenter,
    startAmplitude: guideState.node.warp.amplitude,
    startLocalY: localPoint.y,
    transformFrame: guideState.transformFrame,
  };
};

const beginWaveCyclesEdit = (
  guideState: EditableTextGuideState,
  nodeId: string,
  pointerCanvas: Point | null | undefined
): TextPathEditSession | null => {
  if (guideState.node.warp.kind !== "wave") {
    return null;
  }

  const localPoint = getSessionLocalPoint(guideState, pointerCanvas);

  if (!localPoint) {
    return null;
  }

  return {
    cycleScale:
      guideState.guide.kind === "wave" && guideState.guide.cycleScale
        ? guideState.guide.cycleScale
        : Math.max(estimateBounds(guideState.node).width / 2, 1),
    mode: "cycles",
    nodeId,
    pinnedRenderCenterWorld: guideState.transformFrame.worldCenter,
    startCycles: guideState.node.warp.cycles,
    startLocalX: localPoint.x,
    transformFrame: guideState.transformFrame,
  };
};

const beginSlantEdit = (
  guideState: EditableTextGuideState,
  nodeId: string,
  pointerCanvas: Point | null | undefined
): TextPathEditSession | null => {
  if (guideState.node.warp.kind !== "slant") {
    return null;
  }

  const localPoint = getSessionLocalPoint(guideState, pointerCanvas);

  if (!localPoint) {
    return null;
  }

  return {
    mode: "slant",
    nodeId,
    pinnedRenderCenterWorld: guideState.transformFrame.worldCenter,
    startLocalY: localPoint.y,
    startRise: guideState.node.warp.rise,
    transformFrame: guideState.transformFrame,
  };
};

export const beginTextPathEdit = (
  editor: Editor,
  {
    mode = undefined,
    nodeId = undefined,
    pointerCanvas = undefined,
  }: {
    mode?: TextPathEditMode;
    nodeId?: string;
    pointerCanvas?: Point;
  } = {}
): TextPathEditSession | null => {
  const guideState = getEditableGuideState(editor, nodeId);

  if (!(guideState && nodeId)) {
    return null;
  }

  if (mode === "position") {
    return beginCirclePositionEdit(editor, guideState, nodeId, pointerCanvas);
  }

  if (mode === "bend") {
    return beginArchBendEdit(guideState, nodeId, pointerCanvas);
  }

  if (mode === "amplitude") {
    return beginWaveAmplitudeEdit(guideState, nodeId, pointerCanvas);
  }

  if (mode === "cycles") {
    return beginWaveCyclesEdit(guideState, nodeId, pointerCanvas);
  }

  if (mode === "slant") {
    return beginSlantEdit(guideState, nodeId, pointerCanvas);
  }

  return null;
};
