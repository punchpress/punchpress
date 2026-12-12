import type {
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import { getLeafEffectInk } from "../../effects/effect-ink";
import type {
  Bounds,
  HasTransform,
  PaintedHitRegion,
  Point,
} from "../../primitives/geometry-types";
import { format } from "../../primitives/math";
import { withNodeGeometryBehavior } from "../../primitives/node-geometry";
import { getBounds } from "../../primitives/path-geometry";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../text/model";
import {
  buildBooleanCompoundEntries,
  buildCompoundFillEntries,
} from "./vector-paper-compound";
import {
  BOOLEAN_PATH_COMPOSITIONS,
  getVectorPathComposition,
} from "./vector-path-composition";
import type { VectorPathGeometryLike, VectorRenderEntry } from "./vector-types";

const getWorldBounds = (
  node: HasTransform,
  bbox: Bounds | null | undefined
): Bounds | null => {
  if (!bbox) {
    return null;
  }

  return {
    height: bbox.height,
    maxX: getNodeX(node) + bbox.maxX,
    maxY: getNodeY(node) + bbox.maxY,
    minX: getNodeX(node) + bbox.minX,
    minY: getNodeY(node) + bbox.minY,
    width: bbox.width,
  };
};

const getTransformedPathPoint = (
  node: HasTransform,
  bbox: Bounds,
  point: Point
): Point => {
  const center = {
    x: (bbox.minX + bbox.maxX) / 2,
    y: (bbox.minY + bbox.maxY) / 2,
  };
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;
  const rotation = ((getNodeRotation(node) || 0) * Math.PI) / 180;
  const scaledPoint = {
    x: (point.x - center.x) * scaleX,
    y: (point.y - center.y) * scaleY,
  };

  return {
    x:
      getNodeX(node) +
      center.x +
      scaledPoint.x * Math.cos(rotation) -
      scaledPoint.y * Math.sin(rotation),
    y:
      getNodeY(node) +
      center.y +
      scaledPoint.x * Math.sin(rotation) +
      scaledPoint.y * Math.cos(rotation),
  };
};

const unionBounds = (boundsList: readonly Bounds[]): Bounds | null => {
  const firstBounds = boundsList[0];

  if (!firstBounds) {
    return null;
  }

  return boundsList.slice(1).reduce(
    (bounds, currentBounds) => ({
      height:
        Math.max(bounds.maxY, currentBounds.maxY) -
        Math.min(bounds.minY, currentBounds.minY),
      maxX: Math.max(bounds.maxX, currentBounds.maxX),
      maxY: Math.max(bounds.maxY, currentBounds.maxY),
      minX: Math.min(bounds.minX, currentBounds.minX),
      minY: Math.min(bounds.minY, currentBounds.minY),
      width:
        Math.max(bounds.maxX, currentBounds.maxX) -
        Math.min(bounds.minX, currentBounds.minX),
    }),
    firstBounds
  );
};

const buildNodeSvgTransform = (
  node: HasTransform,
  bbox: Bounds | null | undefined
) => {
  const transforms: string[] = [];
  const x = getNodeX(node) || 0;
  const y = getNodeY(node) || 0;

  if (x || y) {
    transforms.push(`translate(${format(x)} ${format(y)})`);
  }

  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (!(bbox && (rotation || scaleX !== 1 || scaleY !== 1))) {
    return transforms.length > 0 ? transforms.join(" ") : null;
  }

  const centerX = (bbox.minX + bbox.maxX) / 2;
  const centerY = (bbox.minY + bbox.maxY) / 2;

  transforms.push(`translate(${format(centerX)} ${format(centerY)})`);

  if (rotation) {
    transforms.push(`rotate(${format(rotation)})`);
  }

  if (scaleX !== 1 || scaleY !== 1) {
    transforms.push(`scale(${format(scaleX)} ${format(scaleY)})`);
  }

  transforms.push(`translate(${format(-centerX)} ${format(-centerY)})`);

  return transforms.join(" ");
};

const toRenderEntries = (
  pathNode: PathNodeDocument,
  geometry: VectorPathGeometryLike | null | undefined
): VectorRenderEntry[] => {
  if (!(geometry && geometry.paths.length > 0 && geometry.bbox)) {
    return [];
  }

  const transform = buildNodeSvgTransform(pathNode, geometry.bbox);
  const ink = getTransformedInk(pathNode, geometry);

  return geometry.paths.map((path, index) => ({
    // The child's own coordinates, before the entry transform places it.
    bounds: geometry.paintBox ?? null,
    ink,
    closed: path.closed,
    d: path.d,
    fillRule: pathNode.fillRule,
    hasClosedContour: path.hasClosedContour,
    key: `${pathNode.id}-${index}`,
    // Gradients normalize against the child's own unstroked box, in the
    // child's local space (the entry transform only places it).
    paintBox: geometry.paintBox ?? null,
    styleNodeId: pathNode.id,
    transform,
  }));
};

const toRenderHitRegions = (
  pathNode: PathNodeDocument,
  geometry: VectorPathGeometryLike | null | undefined
): PaintedHitRegion[] => {
  if (!(
    geometry?.bbox &&
    geometry.hitRegions &&
    geometry.hitRegions.length > 0
  )) {
    return [];
  }

  const scaleX = getNodeScaleX(pathNode) ?? 1;
  const scaleY = getNodeScaleY(pathNode) ?? 1;
  const strokeScale = Math.max(Math.abs(scaleX), Math.abs(scaleY));

  return geometry.hitRegions.map((region) => ({
    ...region,
    contours: (region.contours || []).map((contour) => ({
      ...contour,
      points: (contour.points || []).map((point) =>
        getTransformedPathPoint(pathNode, geometry.bbox, point)
      ),
    })),
    strokeInsideReach: (region.strokeInsideReach || 0) * strokeScale,
    strokeOutsideReach: (region.strokeOutsideReach || 0) * strokeScale,
  }));
};

const appendDefaultRenderEntries = (
  pathNodes: readonly PathNodeDocument[],
  bounds: Bounds[],
  readyEntries: VectorRenderEntry[],
  getPathGeometry: (
    pathNode: PathNodeDocument
  ) => VectorPathGeometryLike | null | undefined
) => {
  for (const pathNode of pathNodes) {
    const geometry = getPathGeometry(pathNode);
    const worldBounds = getWorldBounds(pathNode, geometry?.bbox || null);

    if (worldBounds) {
      bounds.push(worldBounds);
    }

    readyEntries.push(...toRenderEntries(pathNode, geometry));
  }
};

const getDefaultRenderHitRegions = (
  pathNodes: readonly PathNodeDocument[],
  getPathGeometry: (
    pathNode: PathNodeDocument
  ) => VectorPathGeometryLike | null | undefined
) => {
  return pathNodes.flatMap((pathNode) =>
    toRenderHitRegions(pathNode, getPathGeometry(pathNode))
  );
};

export const buildVectorRenderGeometry = (
  vectorNode: VectorNodeDocument,
  pathNodes: readonly PathNodeDocument[],
  getPathGeometry: (
    pathNode: PathNodeDocument
  ) => VectorPathGeometryLike | null | undefined
) => {
  const visiblePathNodes = pathNodes.filter((node) => node.visible !== false);

  if (visiblePathNodes.length === 0) {
    return null;
  }

  const pathComposition = getVectorPathComposition(vectorNode) || "independent";

  if (pathComposition === "compound-fill") {
    const compoundResult = buildCompoundFillEntries(
      vectorNode,
      visiblePathNodes,
      getPathGeometry
    );

    if (!compoundResult) {
      return null;
    }

    return withNodeGeometryBehavior({
      bbox: compoundResult.bounds,
      guide: null,
      paths: compoundResult.entries,
      ready: true,
      selectionBounds: compoundResult.bounds,
      selectionPoints: compoundResult.selectionPoints,
    });
  }

  if (BOOLEAN_PATH_COMPOSITIONS.has(pathComposition)) {
    const compoundResult = buildBooleanCompoundEntries(
      vectorNode,
      visiblePathNodes,
      getPathGeometry,
      pathComposition
    );

    if (!compoundResult) {
      return null;
    }

    return withNodeGeometryBehavior({
      bbox: compoundResult.bounds,
      guide: null,
      paths: compoundResult.entries,
      ready: true,
      selectionBounds: compoundResult.bounds,
      selectionPoints: compoundResult.selectionPoints,
    });
  }

  const bounds: Bounds[] = [];
  const readyEntries: VectorRenderEntry[] = [];

  appendDefaultRenderEntries(
    visiblePathNodes,
    bounds,
    readyEntries,
    getPathGeometry
  );

  const bbox = unionBounds(bounds);

  if (!bbox) {
    return null;
  }

  return withNodeGeometryBehavior({
    bbox,
    guide: null,
    hitRegions: getDefaultRenderHitRegions(visiblePathNodes, getPathGeometry),
    paths: readyEntries,
    ready: true,
    selectionBounds: bbox,
  });
};

// A child's ink (frame plus miter and cap reach) placed into the vector's
// space through the child's own transform, as an axis-aligned box.
const getTransformedInk = (
  pathNode: PathNodeDocument,
  geometry: VectorPathGeometryLike
) => {
  const ink = getLeafEffectInk(pathNode, geometry);

  if (!(ink && geometry?.bbox)) {
    return null;
  }

  const corners = [
    { x: ink.minX, y: ink.minY },
    { x: ink.maxX, y: ink.minY },
    { x: ink.maxX, y: ink.maxY },
    { x: ink.minX, y: ink.maxY },
  ].map((point) => getTransformedPathPoint(pathNode, geometry.bbox, point));

  return getBounds([{ closed: true, points: corners }]);
};
