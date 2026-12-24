import type { ImportSession } from "./import-session";
import type { Point } from "./svg-matrix";
import { parseLength, roundValue } from "./svg-values";

export interface TextPathRef {
  path: Element;
  startOffset: string | null;
}

interface RunExtent {
  advance: number;
  anchorShift: number;
  glyphAdvance: number;
  halfHeight: number;
}

export type PathPlacement =
  | { bend: number; kind: "arch"; origin: Point; rotation: number }
  | {
      kind: "circle";
      origin: Point;
      warp: {
        inverted: boolean;
        kind: "circle";
        pathPosition: number;
        radius: number;
        sweepDeg: number;
      };
    };

// WARNING: Paper draws a true arc within about 0.03% of its radius. Set this tighter than that and badge text on a circle becomes an arch (2026-12).
const CIRCLE_TOLERANCE = 0.002;
const DEGREES = 180 / Math.PI;

export const placeOnPath = (
  session: ImportSession,
  ref: TextPathRef,
  extent: RunExtent
): PathPlacement | null => {
  const item = createPath(session, ref.path.getAttribute("d"));

  if (!item) {
    return null;
  }

  try {
    const length: number = item.length;
    const center =
      (parseLength(ref.startOffset, { percentOf: length }) ?? 0) +
      extent.anchorShift;
    const at = (fraction: number): Point =>
      item.getPointAt(
        Math.min(
          Math.max(center + (fraction - 0.5) * extent.advance, 0),
          length
        )
      );
    const samples = [0, 0.25, 0.5, 0.75, 1].map(at);

    return (
      fitCircle(samples, item.getTangentAt(Math.min(center, length)), extent) ??
      fitArch(samples, extent)
    );
  } finally {
    item.remove();
  }
};

const fitCircle = (
  samples: Point[],
  tangent: Point,
  { advance, glyphAdvance }: RunExtent
): PathPlacement | null => {
  const [start, , middle, , end] = samples;
  const center = getCircumcenter(start, middle, end);

  if (!center) {
    return null;
  }

  const radius = Math.hypot(middle.x - center.x, middle.y - center.y);
  const onCircle = samples.every(
    (point) =>
      Math.abs(Math.hypot(point.x - center.x, point.y - center.y) - radius) <=
      radius * CIRCLE_TOLERANCE
  );

  if (!onCircle) {
    return null;
  }

  const inverted =
    tangent.y * (center.x - middle.x) - tangent.x * (center.y - middle.y) > 0;
  const angle = Math.atan2(middle.x - center.x, center.y - middle.y) * DEGREES;

  return {
    kind: "circle",
    origin: { x: center.x, y: center.y - radius },
    warp: {
      inverted,
      kind: "circle",
      pathPosition: roundValue((((angle % 360) + 360) % 360) / 360),
      radius: roundValue(radius),
      sweepDeg: roundValue(
        (Math.max(advance - glyphAdvance, 0) / radius) * DEGREES
      ),
    },
  };
};

const fitArch = (
  samples: Point[],
  { halfHeight }: RunExtent
): PathPlacement => {
  const [start, , middle, , end] = samples;
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const origin = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const sag =
    Math.cos(angle) * (middle.y - origin.y) -
    Math.sin(angle) * (middle.x - origin.x);

  return {
    bend: roundValue(sag / halfHeight),
    kind: "arch",
    origin,
    rotation: angle * DEGREES,
  };
};

const getCircumcenter = (a: Point, b: Point, c: Point): Point | null => {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));

  if (Math.abs(d) < 1e-9) {
    return null;
  }

  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;

  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
};

const createPath = (session: ImportSession, data: string | null) => {
  try {
    const item = data ? (session.paper.PathItem.create(data) as any) : null;

    if (item?.className === "Path" && item.length > 0) {
      return item;
    }

    item?.remove();
  } catch {
    return null;
  }

  return null;
};
