import type { Point } from "../../../nodes/primitives/geometry-types";
import type {
  PaperPointLike,
  PaperSegmentLike,
} from "../../../nodes/primitives/paper-types";
import { createId } from "../../../nodes/text/model";
import { buildAppearance } from "./import-paint";
import {
  type ImportScope,
  type ImportSession,
  isHidden,
} from "./import-session";
import { SHAPE_PATH_DATA } from "./shape-path-data";
import { roundValue } from "./svg-values";

// Paths and basic shapes become one path node each. The full matrix (skew
// included) is baked into the contours, so the node transform stays a plain
// translation to the contour bounds center.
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
    const userBox = toBox(item.bounds);
    item.transform(new session.paper.Matrix(...scope.matrix));
    const worldBox = toBox(item.bounds);
    const paths = item.className === "CompoundPath" ? item.children : [item];
    const center = item.bounds.center;
    const contours = paths
      .filter((path) => path.segments.length > 1)
      .map((path) => toContour(path, center));

    if (
      contours.length === 0 ||
      (item.bounds.width === 0 && item.bounds.height === 0)
    ) {
      session.report.count({ kind: "empty-geometry", path: scope.path });
      return;
    }

    const appearance = buildAppearance(
      session,
      scope,
      { matrix: scope.matrix, userBox, worldBox },
      { fill: element.localName !== "line" }
    );

    if (appearance.fills.length === 0 && appearance.strokes.length === 0) {
      return;
    }

    const id = createId();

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

const toContour = (path: ImportedPaperPathItem, center: PaperPointLike) => ({
  closed: Boolean(path.closed),
  segments: path.segments.map((segment: PaperSegmentLike) => ({
    handleIn: toPoint(segment.handleIn),
    handleOut: toPoint(segment.handleOut),
    point: toPoint(segment.point.subtract(center)),
    pointType: segment.isSmooth() ? "smooth" : "corner",
  })),
});

const toPoint = ({ x, y }: Point) => ({ x: roundValue(x), y: roundValue(y) });
