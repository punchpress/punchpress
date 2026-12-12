import type { NodeDocument } from "@punchpress/punch-schema";
import { rotateEffects } from "../../appearance/effects/effect-transform";
import type { Editor } from "../../editor";
import type { BoundsEdges } from "../../nodes/primitives/geometry-types";
import {
  getTransformNumber,
  getWorldRotateNodeUpdate,
} from "./rotate-world-math";
import type { RotateSelectionSession } from "./transform-session-types";

const ROTATION_SNAP_DEGREES = 15;

export const getBoundsCenter = (bounds: BoundsEdges | null | undefined) => {
  if (!bounds) {
    return null;
  }

  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
};

export const getRotateSelectionCenter = (
  editor: Editor,
  requestedNodeIds: readonly string[],
  resolvedNodeIds: readonly string[]
) => {
  // oxlint-disable-next-line punchpress/no-engine-frame-geometry -- the pivot is the frame center, which rotation does not move
  const selectionFrame = editor.getSelectionTransformFrame(requestedNodeIds);
  const frameCenter = getBoundsCenter(selectionFrame?.bounds);

  if (frameCenter) {
    return frameCenter;
  }

  return getBoundsCenter(editor.getSelectionBounds(resolvedNodeIds));
};

export const getSnappedDeltaRotation = (
  session: RotateSelectionSession,
  deltaRotation: number
) => {
  const baseRotation =
    session.mode === "live" && session.baseNodes.size === 1
      ? getTransformNumber([...session.baseNodes.values()][0], "rotation")
      : 0;
  const snapped =
    Math.round((baseRotation + deltaRotation) / ROTATION_SNAP_DEGREES) *
    ROTATION_SNAP_DEGREES;

  return snapped - baseRotation;
};

export const applyAggregateRotation = (
  editor: Editor,
  session: Extract<RotateSelectionSession, { mode: "aggregate" }>,
  deltaRotation: number
) => {
  const containers = session.effectContainers ?? new Map();

  editor.updateNodes(
    [...session.nodeIds, ...containers.keys()],
    (node: NodeDocument) => {
      const containerEffects = containers.get(node.id);

      if (containerEffects) {
        return { effects: rotateEffects(containerEffects, deltaRotation) };
      }

      const baseNode = session.baseNodes.get(node.id);

      if (!baseNode) {
        return node;
      }

      return getWorldRotateNodeUpdate(
        editor,
        baseNode,
        baseNode.bbox,
        session.baseNodes,
        session.selectionCenter,
        deltaRotation
      );
    }
  );
};
