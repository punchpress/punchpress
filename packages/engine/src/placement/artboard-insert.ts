import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getTopmostArtboardAtPoint } from "../nodes/artboard/artboard-hit-test";
import type { Bounds, Point } from "../primitives/geometry-types";
import { getScaledImageNodeUpdate } from "../primitives/group-resize";
import { round } from "../primitives/math";

/**
 * Prepares nodes inserted at a canvas point (drop, paste, asset import):
 * top-level nodes join the topmost artboard under the point, and top-level
 * images are scaled down to fit and kept inside that artboard. Child nodes
 * use world coordinates, so only `parentId` changes for non-image nodes.
 */
export const placeNodesInArtboardAt = <TNode extends NodeDocument>(
  editor: Editor,
  nodes: readonly TNode[],
  point: Point | null | undefined
): TNode[] => {
  const artboard = point ? getTopmostArtboardAtPoint(editor, point) : null;
  const bounds = artboard ? editor.getNodeWorldBounds(artboard.id) : null;

  if (!(artboard && bounds)) {
    return [...nodes];
  }

  const insertedNodeIds = new Set(nodes.map((node) => node.id));

  return nodes.map((node) => {
    if (insertedNodeIds.has(node.parentId)) {
      return node;
    }

    const parented = { ...node, parentId: artboard.id };

    return parented.type === "image"
      ? (fitImageInsideBounds(parented, bounds) as TNode)
      : parented;
  });
};

const fitImageInsideBounds = (
  node: ImageNodeDocument,
  bounds: Bounds
): ImageNodeDocument => {
  const scale = Math.min(
    1,
    bounds.width / node.width,
    bounds.height / node.height
  );
  const scaled =
    scale < 1 ? { ...node, ...getScaledImageNodeUpdate(node, scale) } : node;
  const centerX = node.transform.x + node.width / 2;
  const centerY = node.transform.y + node.height / 2;
  const x =
    scale < 1
      ? bounds.minX + (bounds.width - scaled.width) / 2
      : centerX - scaled.width / 2;
  const y =
    scale < 1
      ? bounds.minY + (bounds.height - scaled.height) / 2
      : centerY - scaled.height / 2;

  return {
    ...scaled,
    transform: {
      ...scaled.transform,
      x: round(clamp(x, bounds.minX, bounds.maxX - scaled.width), 2),
      y: round(clamp(y, bounds.minY, bounds.maxY - scaled.height), 2),
    },
  };
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
