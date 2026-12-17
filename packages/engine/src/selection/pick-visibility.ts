import type { NodeDocument } from "@punchpress/punch-schema";
import { isMaskVisibleAt } from "../appearance";
import type { Editor } from "../editor";
import type { Point } from "../nodes";
import { isImagePaintedAt } from "./image-paint";
import { isNodePaintedAt } from "./painted-hit-test";

export const isNodeExposedAtPoint = (
  editor: Editor,
  nodeId: string,
  point: Point
) => {
  let node = editor.nodes.get(nodeId);
  if (!node || editor.nodes.isLocked(nodeId)) return false;

  while (node) {
    if (!isExposed(editor, node, point)) return false;
    node = editor.nodes.get(node.parentId);
  }
  return true;
};

const isExposed = (
  editor: Editor,
  node: NodeDocument,
  point: Point,
  asBase = false
) => {
  if (node.visible === false || node.opacity === 0) return false;
  if (editor.appearance.masks.getView() === node.id) return true;
  if (node.type === "artboard") {
    const bounds = editor.nodes.getWorldBounds(node.id);
    return (
      !bounds ||
      (point.x >= bounds.minX &&
        point.x <= bounds.maxX &&
        point.y >= bounds.minY &&
        point.y <= bounds.maxY)
    );
  }

  if (
    (("mask" in node && node.mask) ||
      ("vectorMask" in node && node.vectorMask)) &&
    !isMaskVisibleAt(editor, node.id, point)
  ) {
    return false;
  }

  if (
    node.type === "image" &&
    (asBase || editor.appearance.masks.getLayerState(node.id)?.clip === "base")
  ) {
    return isImagePaintedAt(editor, node, point);
  }
  if (!("clipped" in node && node.clipped)) return true;
  const baseId = editor.appearance.masks.getLayerState(node.id)?.clipBaseId;
  return !baseId || paintsClipBase(editor, baseId, point);
};

const paintsClipBase = (
  editor: Editor,
  nodeId: string,
  point: Point
): boolean => {
  const node = editor.nodes.get(nodeId);
  if (!node || !isExposed(editor, node, point, true)) return false;
  if (node.type === "group") {
    return editor.nodes.getChildIds(node.id).some((id) => {
      const child = editor.nodes.get(id);
      return (
        child &&
        !("clipped" in child && child.clipped) &&
        paintsClipBase(editor, id, point)
      );
    });
  }
  return isNodePaintedAt(editor, node.id, point);
};
