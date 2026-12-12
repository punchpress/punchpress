import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { buildNodeCapabilityGeometry } from "../../nodes/node-capabilities";
import type { Point } from "../../nodes/primitives/geometry-types";
import { clamp, round } from "../../nodes/primitives/math";
import {
  getLocalPointFromTransformFrame,
  getNodeTransformForPinnedWorldPoint,
} from "../../nodes/primitives/rotation";
import {
  ARCH_BEND_LIMIT,
  WAVE_CYCLES_MAX,
  WAVE_CYCLES_MIN,
} from "../../nodes/text/model";
import {
  getCirclePointAngleDeg,
  normalizeLoop,
} from "../../nodes/text/text-path";
import {
  getEditableGuideState,
  getPinnedRenderCenterTransform,
} from "./text-path-edit-helpers";
import type {
  EditableTextGuideState,
  TextPathEditSession,
} from "./transform-session-types";

export { beginTextPathEdit } from "./text-path-edit-begin";

const SLANT_DRAG_GAIN = 1.35;
const CIRCLE_POSITION_SNAP_DEG = 15;

const applyPinnedWarpPatch = (
  editor: Editor,
  guideState: EditableTextGuideState,
  nodeId: string,
  pinnedRenderCenterWorld: Point | null | undefined,
  resolveWarp: (node: TextNodeDocument) => TextNodeDocument["warp"] | null
) => {
  editor.updateNode(nodeId, (node: NodeDocument) => {
    if (node.type !== "text") {
      return node;
    }

    const nextWarp = resolveWarp(node);

    if (!nextWarp) {
      return node;
    }

    const nextNode: TextNodeDocument = {
      ...node,
      warp: nextWarp,
    };
    const nextTransform = getPinnedRenderCenterTransform(
      editor,
      pinnedRenderCenterWorld,
      guideState,
      nextNode
    );

    return {
      transform: nextTransform
        ? {
            ...node.transform,
            ...nextTransform,
          }
        : undefined,
      warp: nextWarp,
    };
  });
};

export const updateTextPathEdit = (
  editor: Editor,
  session: TextPathEditSession | null | undefined,
  {
    pointerCanvas = undefined,
    shiftKey = false,
  }: { pointerCanvas?: Point; shiftKey?: boolean } = {}
) => {
  if (!(session && pointerCanvas)) {
    return null;
  }

  const guideState = getEditableGuideState(editor, session.nodeId);

  if (!guideState) {
    return null;
  }

  const localPoint = getLocalPointFromTransformFrame(
    session.transformFrame || guideState.transformFrame,
    pointerCanvas
  );

  if (
    session.mode === "position" &&
    guideState.guide.kind === "circle" &&
    guideState.guide.center
  ) {
    const circleCenter = guideState.guide.center;
    const pointerAngleDeg = getCirclePointAngleDeg(
      { center: circleCenter },
      localPoint
    );
    const nextAngleDeg = pointerAngleDeg + session.angleOffsetDeg;
    const pathAngleDeg = shiftKey
      ? Math.round(nextAngleDeg / CIRCLE_POSITION_SNAP_DEG) *
        CIRCLE_POSITION_SNAP_DEG
      : nextAngleDeg;
    const pathPosition = round(normalizeLoop(pathAngleDeg / 360), 4);

    editor.updateNode(session.nodeId, (node: NodeDocument) => {
      if (!(node.type === "text" && node.warp.kind === "circle")) {
        return node;
      }

      const nextNode = {
        ...node,
        warp: {
          ...node.warp,
          pathPosition,
        },
      };
      const font = editor.fonts.getLoadedFont(node.font);
      const nextGeometry = font
        ? buildNodeCapabilityGeometry(nextNode, font)
        : {
            bbox: guideState.bbox,
            guide: guideState.guide,
          };
      const nextGuide = nextGeometry?.guide as
        | EditableTextGuideState["guide"]
        | null
        | undefined;
      const nextTransform = session.guideCenterWorld
        ? getNodeTransformForPinnedWorldPoint(
            nextNode,
            nextGeometry?.bbox || guideState.bbox,
            nextGuide?.center || circleCenter,
            session.guideCenterWorld
          )
        : null;

      return {
        transform: nextTransform
          ? {
              ...node.transform,
              ...nextTransform,
            }
          : undefined,
        warp: {
          ...node.warp,
          pathPosition,
        },
      };
    });
  }

  if (session.mode === "bend") {
    const bend = round(
      clamp(
        session.startBend +
          (localPoint.y - session.startLocalY) / (session.bendScale || 1),
        -ARCH_BEND_LIMIT,
        ARCH_BEND_LIMIT
      ),
      4
    );

    applyPinnedWarpPatch(
      editor,
      guideState,
      session.nodeId,
      session.pinnedRenderCenterWorld,
      (node) => (node.warp.kind === "arch" ? { ...node.warp, bend } : null)
    );
  }

  if (session.mode === "amplitude") {
    const amplitude = round(
      session.startAmplitude - (localPoint.y - session.startLocalY),
      4
    );

    applyPinnedWarpPatch(
      editor,
      guideState,
      session.nodeId,
      session.pinnedRenderCenterWorld,
      (node) => (node.warp.kind === "wave" ? { ...node.warp, amplitude } : null)
    );
  }

  if (session.mode === "cycles") {
    const cycles = round(
      clamp(
        session.startCycles -
          (localPoint.x - session.startLocalX) / (session.cycleScale || 1),
        WAVE_CYCLES_MIN,
        WAVE_CYCLES_MAX
      ),
      4
    );

    applyPinnedWarpPatch(
      editor,
      guideState,
      session.nodeId,
      session.pinnedRenderCenterWorld,
      (node) => (node.warp.kind === "wave" ? { ...node.warp, cycles } : null)
    );
  }

  if (session.mode === "slant") {
    const rise = round(
      session.startRise +
        (localPoint.y - session.startLocalY) * SLANT_DRAG_GAIN,
      4
    );

    applyPinnedWarpPatch(
      editor,
      guideState,
      session.nodeId,
      session.pinnedRenderCenterWorld,
      (node) => (node.warp.kind === "slant" ? { ...node.warp, rise } : null)
    );
  }

  return session.nodeId;
};
