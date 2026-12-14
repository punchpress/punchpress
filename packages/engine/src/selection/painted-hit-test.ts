import {
  canAlignPaths,
  getVisiblePaintExtent,
  type PaintExtent,
} from "../appearance";
import type { Editor } from "../editor";
import { createHeadlessPaperCompiler } from "../headless-paper-compiler";
import {
  createPaintedHitRegion,
  getVectorChildPathNodes,
  getVectorPathComposition,
  type PaperSegmentLike,
  type Point,
  withNodeGeometryBehavior,
} from "../nodes";

interface FlattenablePaperPath {
  children: FlattenablePaperPath[];
  className: string;
  closed: boolean;
  flatten(flatness: number): void;
  segments: PaperSegmentLike[];
}

const PAINT_NODE_TYPES = new Set(["path", "shape", "text"]);
const FLATNESS = 1.5;

const paperCompiler = createHeadlessPaperCompiler();

export const isNodePaintedAt = (
  editor: Editor,
  nodeId: string,
  point: Point
): boolean => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return false;
  }

  if (node.type === "vector") {
    return getVectorPathComposition(node) === "independent"
      ? getVectorChildPathNodes(editor, node.id).some((pathNode) => {
          return (
            editor.nodes.isEffectivelyVisible(pathNode.id) &&
            isNodePaintedAt(editor, pathNode.id, point)
          );
        })
      : isComposedVectorPaintedAt(editor, node.id, point);
  }

  if (!PAINT_NODE_TYPES.has(node.type)) {
    return editor.nodes.hitTestPoint(nodeId, point);
  }

  const paths = editor.nodes.getRenderGeometry(nodeId)?.paths || [];
  const paint = getVisiblePaintExtent(node, canAlignPaths(paths));

  if (!hasPaint(paint)) {
    return false;
  }

  return editor.nodes.hitTestPoint(nodeId, point, { paint });
};

export const isComposedVectorPaintedAt = (
  editor: Editor,
  vectorNodeId: string,
  point: Point
): boolean => {
  const geometry = editor.nodes.getRenderGeometry(vectorNodeId);
  const entries = (geometry?.paths || []).filter((entry) => entry.d);

  if (!(geometry?.bbox && entries.length > 0)) {
    return false;
  }

  return entries.some((entry) => {
    const styleNode = entry.styleNodeId
      ? editor.nodes.get(entry.styleNodeId)
      : null;
    const paint = getVisiblePaintExtent(
      styleNode,
      entry.hasClosedContour !== false
    );

    if (!(styleNode && hasPaint(paint)) || styleNode.opacity === 0) {
      return false;
    }

    const region = createPaintedHitRegion({
      contours: getFlattenedContours(entry.d),
      fill: paint.filled ? "paint" : null,
      fillRule: entry.fillRule === "evenodd" ? "evenodd" : "nonzero",
      insideReach: paint.insideReach,
      outsideReach: paint.outsideReach,
      stroke: "paint",
    });

    return withNodeGeometryBehavior({
      bbox: geometry.bbox,
      hitRegions: [region],
    }).hitTestPoint(point);
  });
};

const hasPaint = (paint: PaintExtent) => {
  return paint.filled || paint.insideReach > 0 || paint.outsideReach > 0;
};

const getFlattenedContours = (d: string) => {
  return paperCompiler.run((scope) => {
    const item = scope.PathItem.create(d) as unknown as FlattenablePaperPath;
    const paths = item.className === "CompoundPath" ? item.children : [item];

    return paths
      .filter((path) => path.segments.length > 0)
      .map((path) => {
        path.flatten(FLATNESS);

        return {
          closed: path.closed,
          points: path.segments.map((segment) => ({
            x: segment.point.x,
            y: segment.point.y,
          })),
        };
      });
  });
};
