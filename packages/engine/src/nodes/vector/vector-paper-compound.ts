import type {
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import { getLeafEffectInk } from "../../appearance/effects/effect-ink";
import { getPaintExtent } from "../../appearance/paint-extent";
import type { Bounds, Point } from "../primitives/geometry-types";
import { createHeadlessPaperCompiler } from "../primitives/headless-paper-compiler";
import type {
  PaperPathLike,
  PaperRectLike,
  PaperScopeLike,
} from "../primitives/paper-types";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../text/model";
import { getVectorBooleanMethodName } from "./vector-path-composition";
import type { VectorPathGeometryLike, VectorRenderEntry } from "./vector-types";

const paperCompiler = createHeadlessPaperCompiler();

const applyPathNodeTransform = (
  scope: PaperScopeLike,
  item: PaperPathLike,
  node: PathNodeDocument,
  bbox: Bounds
) => {
  const center = new scope.Point(
    (bbox.minX + bbox.maxX) / 2,
    (bbox.minY + bbox.maxY) / 2
  );
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (rotation) {
    item.rotate(rotation, center);
  }

  if (scaleX !== 1 || scaleY !== 1) {
    item.scale(scaleX, scaleY, center);
  }

  item.translate(new scope.Point(getNodeX(node), getNodeY(node)));
};

const createPaperItemFromPathNode = (
  scope: PaperScopeLike,
  pathNode: PathNodeDocument,
  geometry: VectorPathGeometryLike | null | undefined
): PaperPathLike | null => {
  if (!(geometry && geometry.paths.length > 0 && geometry.bbox)) {
    return null;
  }

  const pathItems = geometry.paths
    .map((path) => scope.PathItem.create(path.d))
    .filter((item): item is PaperPathLike => Boolean(item));

  if (pathItems.length === 0) {
    return null;
  }

  const item =
    pathItems.length === 1
      ? pathItems[0]
      : pathItems.reduce((compoundPath, pathItem) => {
          pathItem.addTo(compoundPath);
          return compoundPath;
        }, new scope.CompoundPath());

  item.fillRule = pathNode.fillRule === "evenodd" ? "evenodd" : "nonzero";
  applyPathNodeTransform(scope, item, pathNode, geometry.bbox);

  return item;
};

const expandBounds = (bounds: Bounds | null, reach = 0): Bounds | null => {
  if (!bounds) {
    return null;
  }

  const strokeInset = Math.max(0, reach);

  return {
    height: bounds.height + strokeInset * 2,
    maxX: bounds.maxX + strokeInset,
    maxY: bounds.maxY + strokeInset,
    minX: bounds.minX - strokeInset,
    minY: bounds.minY - strokeInset,
    width: bounds.width + strokeInset * 2,
  };
};

const toBounds = (bounds: PaperRectLike | null | undefined): Bounds | null => {
  if (!bounds) {
    return null;
  }

  return {
    height: bounds.height,
    maxX: bounds.right,
    maxY: bounds.bottom,
    minX: bounds.left,
    minY: bounds.top,
    width: bounds.width,
  };
};

const getPaperResultPaths = (item: PaperPathLike): PaperPathLike[] => {
  if (item.className === "CompoundPath") {
    return item.children.filter(
      (child) => child.className === "Path" && child.segments.length > 0
    );
  }

  if (item.className === "Path" && item.segments.length > 0) {
    return [item];
  }

  return [];
};

const getPaperPathSelectionPoints = (
  paths: readonly PaperPathLike[]
): Point[] => {
  return paths.flatMap((path) =>
    path.segments.flatMap((segment) => {
      const points: Point[] = [{ x: segment.point.x, y: segment.point.y }];

      if (segment.handleIn.x || segment.handleIn.y) {
        points.push({
          x: segment.point.x + segment.handleIn.x,
          y: segment.point.y + segment.handleIn.y,
        });
      }

      if (segment.handleOut.x || segment.handleOut.y) {
        points.push({
          x: segment.point.x + segment.handleOut.x,
          y: segment.point.y + segment.handleOut.y,
        });
      }

      return points;
    })
  );
};

export interface CompoundEntriesResult {
  bounds: Bounds;
  entries: VectorRenderEntry[];
  selectionPoints: Point[];
}

export const buildCompoundFillEntries = (
  vectorNode: VectorNodeDocument,
  pathNodes: readonly PathNodeDocument[],
  getPathGeometry: (
    pathNode: PathNodeDocument
  ) => VectorPathGeometryLike | null | undefined
): CompoundEntriesResult | null => {
  return paperCompiler.run((rawScope) => {
    const scope = rawScope as PaperScopeLike;
    const sourceItems = pathNodes
      .map((pathNode) =>
        createPaperItemFromPathNode(scope, pathNode, getPathGeometry(pathNode))
      )
      .filter((item): item is PaperPathLike => Boolean(item));

    if (sourceItems.length !== pathNodes.length) {
      return null;
    }

    const boundsItem = new scope.Group();

    for (const item of sourceItems) {
      item.clone().addTo(boundsItem);
    }

    const resultPaths = sourceItems.flatMap((item) =>
      getPaperResultPaths(item)
    );
    const styleNode = pathNodes.at(-1) || pathNodes[0];
    const paintBox = toBounds(boundsItem.bounds);
    const hasClosedContour = resultPaths.some((path) => path.closed);
    const bounds = expandBounds(
      paintBox,
      getPaintExtent(styleNode, hasClosedContour).outsideReach
    );

    if (!(bounds && resultPaths.length > 0)) {
      return null;
    }

    return {
      bounds,
      entries: [
        {
          bounds: paintBox,
          ink: getLeafEffectInk(styleNode, { bbox: bounds }),
          closed: resultPaths.every((path) => path.closed),
          d: resultPaths
            .map((path) => path.pathData || path.getPathData())
            .join(" "),
          fillRule: styleNode.fillRule,
          hasClosedContour,
          key: `${vectorNode.id}-compound-fill`,
          paintBox,
          styleNodeId: styleNode.id,
          transform: null,
        },
      ],
      selectionPoints: getPaperPathSelectionPoints(resultPaths),
    };
  });
};

export const buildBooleanCompoundEntries = (
  vectorNode: VectorNodeDocument,
  pathNodes: readonly PathNodeDocument[],
  getPathGeometry: (
    pathNode: PathNodeDocument
  ) => VectorPathGeometryLike | null | undefined,
  pathComposition: string
): CompoundEntriesResult | null => {
  return paperCompiler.run((rawScope) => {
    const scope = rawScope as PaperScopeLike;
    const sourceItems = pathNodes
      .map((pathNode) =>
        createPaperItemFromPathNode(scope, pathNode, getPathGeometry(pathNode))
      )
      .filter((item): item is PaperPathLike => Boolean(item));

    if (sourceItems.length !== pathNodes.length) {
      return null;
    }

    const [firstItem, ...restItems] = sourceItems;

    if (!firstItem) {
      return null;
    }

    const methodName = getVectorBooleanMethodName(pathComposition);
    const resultItem = restItems.reduce(
      (currentItem, item) => currentItem[methodName](item),
      firstItem
    );
    const styleNode = pathNodes.at(-1) || pathNodes[0];
    const paintBox = toBounds(resultItem.bounds);
    const resultPaths = getPaperResultPaths(resultItem);
    const bounds = expandBounds(
      paintBox,
      getPaintExtent(
        styleNode,
        resultPaths.some((path) => path.closed)
      ).outsideReach
    );
    const entries: VectorRenderEntry[] =
      resultPaths.length > 0
        ? [
            {
              bounds: paintBox,
              ink: getLeafEffectInk(styleNode, { bbox: bounds }),
              closed: resultPaths.every((path) => path.closed),
              d: resultPaths
                .map((path) => path.pathData || path.getPathData())
                .join(" "),
              fillRule: styleNode.fillRule,
              hasClosedContour: resultPaths.some((path) => path.closed),
              key: `${vectorNode.id}-boolean`,
              paintBox,
              styleNodeId: styleNode.id,
              transform: null,
            },
          ]
        : [];
    const selectionPoints = getPaperPathSelectionPoints(
      getPaperResultPaths(resultItem)
    );

    return bounds && entries.length > 0
      ? { bounds, entries, selectionPoints }
      : null;
  });
};
