import type { PathContour, Point } from "../../primitives/geometry-types";
import { clamp, format } from "../../primitives/math";
import { getBounds, mapContours } from "../../primitives/path-geometry";
import {
  getArchGuide,
  getSlantGuide,
  getWaveGuide,
  unionBounds,
} from "./text-guides";
import type {
  CircleGuide,
  CircleTextNode,
  CircleWarp,
  GlyphLayoutMatrix,
  TextGeometryPath,
  TextGlyphLayout,
} from "./text-types";
import { TEXT_TRACKING_RANGE } from "./tracking";

export { getArchGuide, getSlantGuide, getWaveGuide };

const CIRCLE_MIN_COLLAPSED_GAP_EM = 0.12;
const POSITION_HANDLE_OFFSET = 28;

export const normalizeLoop = (value: number) => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const normalized = value % 1;
  return normalized < 0 ? normalized + 1 : normalized;
};

export const normalizeAngleDeg = (value: number) => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
};

export const getCircleCenterAngleDeg = (
  warp: Pick<CircleWarp, "pathPosition">
) => {
  return normalizeLoop(warp.pathPosition) * 360;
};

export const getCirclePoint = (radius: number, angleDeg: number): Point => {
  const angleRad = (angleDeg * Math.PI) / 180;

  return {
    x: radius * Math.sin(angleRad),
    y: radius - radius * Math.cos(angleRad),
  };
};

const buildCirclePathD = (radius: number) => {
  return [
    `M 0 ${format(0)}`,
    `A ${format(radius)} ${format(radius)} 0 1 1 0 ${format(radius * 2)}`,
    `A ${format(radius)} ${format(radius)} 0 1 1 0 ${format(0)}`,
  ].join(" ");
};

const buildCircleArcPathD = (
  radius: number,
  startAngleDeg: number,
  sweepDeg: number
) => {
  const absoluteSweep = Math.abs(sweepDeg);

  if (absoluteSweep <= 0.001) {
    const point = getCirclePoint(radius, startAngleDeg);
    return `M ${format(point.x)} ${format(point.y)}`;
  }

  if (absoluteSweep >= 359.999) {
    return buildCirclePathD(radius);
  }

  const start = getCirclePoint(radius, startAngleDeg);
  const end = getCirclePoint(radius, startAngleDeg + sweepDeg);

  return [
    `M ${format(start.x)} ${format(start.y)}`,
    `A ${format(radius)} ${format(radius)} 0 ${absoluteSweep > 180 ? 1 : 0} ${
      sweepDeg >= 0 ? 1 : 0
    } ${format(end.x)} ${format(end.y)}`,
  ].join(" ");
};

export const getCircleGuide = (warp: CircleWarp): CircleGuide => {
  const radius = Math.max(1, warp.radius);
  const centerAngleDeg = getCircleCenterAngleDeg(warp);

  return {
    activePathD: buildCircleArcPathD(
      radius,
      centerAngleDeg - warp.sweepDeg / 2,
      warp.sweepDeg
    ),
    bounds: {
      height: radius * 2,
      maxX: radius,
      maxY: radius * 2,
      minX: -radius,
      minY: 0,
      width: radius * 2,
    },
    center: {
      x: 0,
      y: radius,
    },
    centerAngleDeg,
    handles: [
      {
        key: "position",
        point: getCirclePoint(radius + POSITION_HANDLE_OFFSET, centerAngleDeg),
        role: "position",
      },
    ],
    kind: "circle",
    pathD: buildCirclePathD(radius),
    radius,
  };
};

export const getCirclePointAngleDeg = (
  guide: Pick<CircleGuide, "center">,
  point: Point
) => {
  return normalizeAngleDeg(
    (Math.atan2(point.x - guide.center.x, guide.center.y - point.y) * 180) /
      Math.PI
  );
};

export const getCircleTrackingSpanDeg = (
  node: Pick<CircleTextNode, "fontSize" | "tracking" | "warp">,
  glyphCount: number
) => {
  if (glyphCount <= 1) {
    return Math.abs(node.warp.sweepDeg);
  }

  const baseSpanDeg = Math.abs(node.warp.sweepDeg);
  const collapsedGapPx = Math.max(
    node.fontSize * CIRCLE_MIN_COLLAPSED_GAP_EM,
    4
  );
  const collapsedGapDeg =
    (collapsedGapPx / Math.max(node.warp.radius, 1)) * (180 / Math.PI);
  const collapsedSpanDeg = collapsedGapDeg * (glyphCount - 1);
  const fullCircleSpanDeg = 360 - 360 / glyphCount;

  if (node.tracking < 0) {
    const progress = clamp(node.tracking / TEXT_TRACKING_RANGE.min, 0, 1);

    return (
      baseSpanDeg +
      (Math.min(collapsedSpanDeg, baseSpanDeg) - baseSpanDeg) * progress
    );
  }

  if (node.tracking > 0) {
    const progress = clamp(node.tracking / TEXT_TRACKING_RANGE.max, 0, 1);

    return (
      baseSpanDeg +
      (Math.max(fullCircleSpanDeg, baseSpanDeg) - baseSpanDeg) * progress
    );
  }

  return baseSpanDeg;
};

export const buildCircleTextGeometry = (
  layout: TextGlyphLayout,
  node: CircleTextNode
) => {
  const guide = getCircleGuide(node.warp);
  const isInverted = node.warp.inverted === true;
  const spanDeg = getCircleTrackingSpanDeg(node, layout.glyphs.length);
  const signedSpanDeg = isInverted ? -spanDeg : spanDeg;
  const paths: TextGeometryPath[] = [];
  const mergedContours: PathContour[] = [];
  const baseCenters =
    layout.naturalGlyphCenters ||
    layout.glyphs.map((glyph) => glyph.baseX + glyph.centerX);
  const baseCenterOrigin =
    baseCenters.length > 0
      ? ((baseCenters[0] ?? 0) + (baseCenters.at(-1) ?? 0)) / 2
      : 0;
  const baseSpanWidth =
    baseCenters.length > 1
      ? Math.max((baseCenters.at(-1) ?? 0) - (baseCenters[0] ?? 0), 1)
      : 1;

  for (const [index, glyph] of layout.glyphs.entries()) {
    const centeredX = (baseCenters[index] ?? 0) - baseCenterOrigin;
    const angleDeg =
      guide.centerAngleDeg + (centeredX / baseSpanWidth) * signedSpanDeg;
    const rotationDeg = angleDeg + (isInverted ? 180 : 0);
    const point = getCirclePoint(guide.radius, angleDeg);

    paths.push({
      bounds: glyph.bounds ?? null,
      key: `glyph-${index}`,
      d: glyph.path,
      layoutMatrix: getGlyphLayoutMatrix(
        Number(format(point.x)),
        Number(format(point.y)),
        Number(format(rotationDeg)),
        Number(format(-glyph.centerX)),
        Number(format(glyph.baseY))
      ),
      transform: `translate(${format(point.x)} ${format(point.y)}) rotate(${format(
        rotationDeg
      )}) translate(${format(-glyph.centerX)} ${format(glyph.baseY)})`,
    });

    mergedContours.push(
      ...mapContours(glyph.contours, (contourPoint) => {
        const shiftedX = contourPoint.x - glyph.centerX;
        const shiftedY = contourPoint.y + glyph.baseY;
        const angleRad = (rotationDeg * Math.PI) / 180;
        const rotatedX =
          shiftedX * Math.cos(angleRad) - shiftedY * Math.sin(angleRad);
        const rotatedY =
          shiftedX * Math.sin(angleRad) + shiftedY * Math.cos(angleRad);

        return {
          x: rotatedX + point.x,
          y: rotatedY + point.y,
        };
      })
    );
  }

  const bbox = getBounds(mergedContours);

  return {
    bbox,
    contours: mergedContours,
    guide,
    paths,
    selectionBounds: unionBounds(bbox, guide.bounds),
  };
};

// translate(x y) rotate(deg) translate(shift shiftY), from the same rounded values
// the glyph's transform string uses, so paint servers can undo it exactly.
const getGlyphLayoutMatrix = (
  x: number,
  y: number,
  deg: number,
  shift: number,
  shiftY = 0
): GlyphLayoutMatrix => {
  const radians = (deg * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    a: cos,
    b: sin,
    c: -sin,
    d: cos,
    e: x + cos * shift - sin * shiftY,
    f: y + sin * shift + cos * shiftY,
  };
};
