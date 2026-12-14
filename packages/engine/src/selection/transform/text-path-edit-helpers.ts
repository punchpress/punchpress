import type { TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  type Bounds,
  buildNodeCapabilityGeometry,
  estimateBounds,
  getArchGuide,
  getCircleGuide,
  getLocalBoundsCenter,
  getNodeTransformForPinnedWorldPoint,
  getNodeWorldTransform,
  getSlantGuide,
  getWaveGuide,
  type Point,
} from "../../nodes";
import type { EditableTextGuideState } from "./transform-session-types";

const getFallbackEditableGuide = (node: TextNodeDocument, bbox: Bounds) => {
  if (node.warp.kind === "arch") {
    return getArchGuide(bbox, node.warp.bend, bbox);
  }

  if (node.warp.kind === "circle") {
    return getCircleGuide(node.warp);
  }

  if (node.warp.kind === "wave") {
    return getWaveGuide(bbox, node.warp.amplitude, node.warp.cycles, bbox);
  }

  if (node.warp.kind === "slant") {
    return getSlantGuide(bbox, node.warp.rise, bbox);
  }

  return null;
};

export const getEditableGuideState = (
  editor: Editor,
  nodeId: string | null | undefined
): EditableTextGuideState | null => {
  if (!nodeId) {
    return null;
  }

  const node = editor.nodes.get(nodeId);

  if (node?.type !== "text") {
    return null;
  }

  const geometry = editor.nodes.getGeometry(nodeId);
  const bbox = geometry?.bbox || estimateBounds(node);
  const guide = geometry?.guide || getFallbackEditableGuide(node, bbox);

  if (!guide) {
    return null;
  }

  return {
    bbox,
    guide: guide as EditableTextGuideState["guide"],
    node,
    transformFrame: getNodeWorldTransform(node, bbox),
  };
};

export const getPinnedRenderCenterTransform = (
  editor: Editor,
  pinnedRenderCenterWorld: Point | null | undefined,
  guideState: EditableTextGuideState,
  nextNode: TextNodeDocument
) => {
  if (!pinnedRenderCenterWorld) {
    return null;
  }

  const font = editor.fonts.getLoadedFont(nextNode.font);
  const nextGeometry = font
    ? buildNodeCapabilityGeometry(nextNode, font)
    : {
        bbox: guideState.bbox,
        guide: guideState.guide,
      };

  if (!nextGeometry?.bbox) {
    return null;
  }

  return getNodeTransformForPinnedWorldPoint(
    nextNode,
    nextGeometry.bbox,
    getLocalBoundsCenter(nextGeometry.bbox),
    pinnedRenderCenterWorld
  );
};
