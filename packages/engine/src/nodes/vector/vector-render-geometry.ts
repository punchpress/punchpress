import type {
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Bounds, PaintedHitRegion } from "../primitives/geometry-types";
import { withNodeGeometryBehavior } from "../primitives/node-geometry";
import { getNodeScaleX, getNodeScaleY } from "../text/model";
import {
  buildBooleanCompoundEntries,
  buildCompoundFillEntries,
} from "./vector-paper-compound";
import {
  BOOLEAN_PATH_COMPOSITIONS,
  getVectorPathComposition,
} from "./vector-path-composition";
import {
  buildNodeSvgTransform,
  getTransformedInk,
  getTransformedPathPoint,
  getWorldBounds,
  unionBounds,
} from "./vector-render-transform";
import type { VectorPathGeometryLike, VectorRenderEntry } from "./vector-types";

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
    bounds: geometry.paintBox ?? null,
    ink,
    closed: path.closed,
    d: path.d,
    fillRule: pathNode.fillRule,
    hasClosedContour: path.hasClosedContour,
    key: `${pathNode.id}-${index}`,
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
