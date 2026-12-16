import {
  createId,
  type PaperPointLike,
  type PaperSegmentLike,
  type Point,
} from "../../../nodes";
import { buildAppearance } from "./import-paint";
import {
  type ImportScope,
  type ImportSession,
  isHidden,
} from "./import-session";
import { SHAPE_PATH_DATA } from "./shape-path-data";
import type { Matrix } from "./svg-matrix";
import { roundValue } from "./svg-values";

const isIdentityMatrix = (matrix: Matrix) => {
  return (
    matrix[0] === 1 &&
    matrix[1] === 0 &&
    matrix[2] === 0 &&
    matrix[3] === 1 &&
    matrix[4] === 0 &&
    matrix[5] === 0
  );
};

const usesPaintServer = (value: string) => {
  return value.startsWith("url(");
};

export const importShape = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const data = SHAPE_PATH_DATA[element.localName](element, scope.viewport);
  const item = data ? createPathItem(session, data) : null;

  if (!item) {
    session.report.count({ kind: "empty-geometry", path: scope.path });
    return;
  }

  try {
    const identity = isIdentityMatrix(scope.matrix);
    const needsUserBox =
      !identity &&
      (usesPaintServer(scope.style.fill) ||
        usesPaintServer(scope.style.stroke));
    const userBox = needsUserBox ? toBox(item.bounds) : null;

    if (!identity) {
      item.transform(new session.paper.Matrix(...scope.matrix));
    }

    const worldBounds = item.bounds;
    const worldBox = toBox(worldBounds);
    const paths = item.className === "CompoundPath" ? item.children : [item];
    const hasValidContour = paths.some((path) => path.segments.length > 1);

    if (
      !hasValidContour ||
      (worldBounds.width === 0 && worldBounds.height === 0)
    ) {
      session.report.count({ kind: "empty-geometry", path: scope.path });
      return;
    }

    const appearance = buildAppearance(
      session,
      scope,
      { matrix: scope.matrix, userBox: userBox ?? worldBox, worldBox },
      { fill: element.localName !== "line" }
    );

    if (appearance.fills.length === 0 && appearance.strokes.length === 0) {
      return;
    }

    const id = createId();

    if (session.measureOnly) {
      session.addNode({
        id,
        parentId: scope.parentId,
        type: "path",
      });
      session.coverPoints(id, [
        { x: worldBox.minX, y: worldBox.minY },
        { x: worldBox.maxX, y: worldBox.maxY },
      ]);
      return;
    }

    const center = worldBounds.center;
    const contours = [];
    for (const path of paths) {
      if (path.segments.length > 1) {
        contours.push(toContour(path, center));
      }
    }

    session.addNode({
      appearance,
      contours,
      fillRule: scope.style.fillRule === "evenodd" ? "evenodd" : "nonzero",
      id,
      opacity: scope.style.opacity,
      parentId: scope.parentId,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: roundValue(center.x),
        y: roundValue(center.y),
      },
      type: "path",
      visible: !isHidden(scope.style),
    });
    session.coverPoints(id, [
      { x: worldBox.minX, y: worldBox.minY },
      { x: worldBox.maxX, y: worldBox.maxY },
    ]);
  } finally {
    item.remove();
  }
};

interface ImportedPaperBounds {
  center: PaperPointLike;
  height: number;
  width: number;
  x: number;
  y: number;
}

interface ImportedPaperPathItem {
  bounds: ImportedPaperBounds;
  children: ImportedPaperPathItem[];
  className: string;
  closed: boolean;
  remove(): void;
  segments: PaperSegmentLike[];
  transform(matrix: unknown): void;
}

const createPathItem = (
  session: ImportSession,
  data: string
): ImportedPaperPathItem | null => {
  try {
    return session.paper.PathItem.create(
      data
    ) as unknown as ImportedPaperPathItem | null;
  } catch {
    return null;
  }
};

const toBox = ({ x, y, width, height }: ImportedPaperBounds) => ({
  maxX: x + width,
  maxY: y + height,
  minX: x,
  minY: y,
});

const toContour = (path: ImportedPaperPathItem, center: PaperPointLike) => {
  const centerX = center.x;
  const centerY = center.y;
  const segments = path.segments;
  const result = new Array(segments.length);

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const handleIn = segment.handleIn;
    const handleOut = segment.handleOut;
    const hasHandles =
      handleIn.x !== 0 ||
      handleIn.y !== 0 ||
      handleOut.x !== 0 ||
      handleOut.y !== 0;

    result[index] = {
      handleIn: toPoint(handleIn),
      handleOut: toPoint(handleOut),
      point: {
        x: roundValue(segment.point.x - centerX),
        y: roundValue(segment.point.y - centerY),
      },
      pointType: hasHandles && segment.isSmooth() ? "smooth" : "corner",
    };
  }

  return {
    closed: Boolean(path.closed),
    segments: result,
  };
};

const toPoint = ({ x, y }: Point) => ({ x: roundValue(x), y: roundValue(y) });
