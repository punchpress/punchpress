import { getAppearanceDraws } from "./appearance-render-plan";
import type { Appearance, Paint } from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";

export interface PaintExtent {
  filled: boolean;
  insideReach: number;
  outsideReach: number;
}

const alignedExtents = new WeakMap<Appearance, PaintExtent>();
const centeredExtents = new WeakMap<Appearance, PaintExtent>();
const alignedVisibleExtents = new WeakMap<Appearance, PaintExtent>();
const centeredVisibleExtents = new WeakMap<Appearance, PaintExtent>();

export const getPaintExtent = (
  node: unknown,
  alignable = true
): PaintExtent => {
  const appearance = getNodeAppearance(node);
  const cache = alignable ? alignedExtents : centeredExtents;
  const cached = cache.get(appearance);

  if (cached) {
    return cached;
  }

  const extent = {
    filled: appearance.fills.some((layer) => layer.enabled),
    insideReach: 0,
    outsideReach: 0,
  };

  for (const layer of appearance.strokes) {
    if (!layer.enabled) {
      continue;
    }

    const align = alignable ? layer.align : "center";
    const inside =
      align === "center"
        ? layer.width / 2
        : align === "inside"
          ? layer.width
          : 0;
    const outside =
      align === "center"
        ? layer.width / 2
        : align === "outside"
          ? layer.width
          : 0;

    extent.insideReach = Math.max(extent.insideReach, inside);
    extent.outsideReach = Math.max(extent.outsideReach, outside);
  }

  cache.set(appearance, extent);

  return extent;
};

export const getVisiblePaintExtent = (
  node: unknown,
  alignable = true
): PaintExtent => {
  const appearance = getNodeAppearance(node);
  const cache = alignable ? alignedVisibleExtents : centeredVisibleExtents;
  const cached = cache.get(appearance);

  if (cached) {
    return cached;
  }

  const extent = { filled: false, insideReach: 0, outsideReach: 0 };

  for (const draw of getAppearanceDraws(appearance, alignable)) {
    if (!isPaintVisible(draw.paint)) {
      continue;
    }

    if (draw.kind === "fill") {
      extent.filled = true;
      continue;
    }

    const inside =
      draw.align === "center"
        ? draw.width / 2
        : draw.align === "inside"
          ? draw.width
          : 0;
    const outside =
      draw.align === "center"
        ? draw.width / 2
        : draw.align === "outside"
          ? draw.width
          : 0;

    extent.insideReach = Math.max(extent.insideReach, inside);
    extent.outsideReach = Math.max(extent.outsideReach, outside);
  }

  cache.set(appearance, extent);

  return extent;
};

export const getPaintHitStyle = (node: unknown, alignable = true) => {
  const { filled, insideReach, outsideReach } = getPaintExtent(node, alignable);
  const stroked = insideReach > 0 || outsideReach > 0;

  return {
    fill: filled || !stroked ? "paint" : null,
    insideReach,
    outsideReach,
    paints: true,
    stroke: stroked ? "paint" : null,
  };
};

const isPaintVisible = (paint: Paint) => {
  if (paint.kind !== "linear-gradient") {
    return true;
  }

  if (paint.start.x === paint.end.x && paint.start.y === paint.end.y) {
    return (paint.stops.at(-1)?.opacity ?? 1) > 0;
  }

  return paint.stops.some((stop) => stop.opacity > 0);
};

export const getPaintSignature = (node: unknown, alignable = true) => {
  const { filled, insideReach, outsideReach } = getPaintExtent(node, alignable);

  return `${filled ? 1 : 0}:${insideReach}:${outsideReach}`;
};
