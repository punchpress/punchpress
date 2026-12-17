import type { Editor } from "../../editor";
import type { BoundsEdges, Point } from "../primitives/geometry-types";

export const containsPoint = (
  bounds: BoundsEdges | null | undefined,
  point: Point | null | undefined
) => {
  return Boolean(
    bounds &&
    point &&
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.y >= bounds.minY &&
    point.y <= bounds.maxY
  );
};

export const getTopmostArtboardAtPoint = (
  editor: Editor,
  point: Point,
  excludedNodeIds: ReadonlySet<string> = new Set()
) => {
  const candidates = editor.nodes.getSpatialIndex().queryArtboardIds({
    height: 0,
    maxX: point.x,
    maxY: point.y,
    minX: point.x,
    minY: point.y,
    width: 0,
  });

  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    const nodeId = candidates[index];
    if (excludedNodeIds.has(nodeId)) {
      continue;
    }

    const node = editor.nodes.get(nodeId);
    if (node) {
      return node;
    }
  }

  return null;
};
