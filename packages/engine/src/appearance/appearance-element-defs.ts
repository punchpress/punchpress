import { format } from "../nodes/primitives/math";
import type { SvgElement } from "./appearance-elements";
import {
  formatPaintNumber,
  type GradientDef,
} from "./appearance-paint-servers";
import type {
  AppearanceObject,
  AppearancePath,
  AppearanceStrokeDraw,
  Bounds,
} from "./appearance-types";

export type MakeId = (key: string) => string;

const EMPTY_BOUNDS: Bounds = {
  height: 0,
  maxX: 0,
  maxY: 0,
  minX: 0,
  minY: 0,
  width: 0,
};

export const addClip = (
  path: AppearancePath,
  makeId: MakeId,
  object: AppearanceObject,
  defs: Map<string, SvgElement>
) => {
  const id = makeId(
    JSON.stringify(["clip", object.key, path.d, path.fillRule ?? ""])
  );

  defs.set(id, {
    attributes: { clipPathUnits: "userSpaceOnUse", id },
    children: [
      {
        attributes: {
          d: path.d,
          ...(path.fillRule ? { "clip-rule": path.fillRule } : {}),
        },
        key: "shape",
        tag: "path",
      },
    ],
    key: id,
    tag: "clipPath",
  });

  return id;
};

export const addMask = (
  path: AppearancePath,
  makeId: MakeId,
  object: AppearanceObject,
  defs: Map<string, SvgElement>
) => {
  const id = makeId(
    JSON.stringify(["mask", object.key, path.d, path.fillRule ?? ""])
  );
  const region = getMaskRegion(path, object);
  const regionAttributes = {
    height: format(region.height),
    width: format(region.width),
    x: format(region.minX),
    y: format(region.minY),
  };

  defs.set(id, {
    attributes: {
      "color-interpolation": "sRGB",
      id,
      maskContentUnits: "userSpaceOnUse",
      maskUnits: "userSpaceOnUse",
      "mask-type": "luminance",
      ...regionAttributes,
    },
    children: [
      {
        attributes: { ...regionAttributes, fill: "#ffffff", stroke: "none" },
        key: "reach",
        tag: "rect",
      },
      {
        attributes: {
          d: path.d,
          fill: "#000000",
          ...(path.fillRule ? { "fill-rule": path.fillRule } : {}),
          stroke: "none",
        },
        key: "shape",
        tag: "path",
      },
    ],
    key: id,
    tag: "mask",
  });

  return id;
};

export const buildGradient = (def: GradientDef): SvgElement => {
  return {
    attributes: {
      gradientUnits: "userSpaceOnUse",
      id: def.id,
      ...(def.transform ? { gradientTransform: def.transform } : {}),
      x1: formatPaintNumber(def.x1),
      x2: formatPaintNumber(def.x2),
      y1: formatPaintNumber(def.y1),
      y2: formatPaintNumber(def.y2),
    },
    children: def.stops.map((stop, index) => ({
      attributes: {
        offset: formatPaintNumber(stop.offset),
        "stop-color": stop.color,
        ...opacityAttributes("stop-opacity", stop.opacity),
      },
      key: String(index),
      tag: "stop" as const,
    })),
    key: def.id,
    tag: "linearGradient",
  };
};

export const withOpacity = (
  element: SvgElement,
  opacity: number
): SvgElement => {
  return opacity >= 1
    ? element
    : {
        ...element,
        attributes: { ...element.attributes, opacity: format(opacity) },
      };
};

export const opacityAttributes = (name: string, value: number) => {
  return value >= 1 ? {} : { [name]: format(value) };
};

const getMaskRegion = (path: AppearancePath, object: AppearanceObject) => {
  const box = getPathLocalBounds(path, object);
  const reach = object.draws.reduce((farthest, draw) => {
    return draw.kind === "stroke" && draw.align === "outside"
      ? Math.max(farthest, getOutsideReach(draw))
      : farthest;
  }, 0);
  const slack = 2 + 0.02 * Math.max(box.width, box.height);
  const grow = reach + slack;

  return {
    height: box.height + grow * 2,
    minX: box.minX - grow,
    minY: box.minY - grow,
    width: box.width + grow * 2,
  };
};

const getOutsideReach = (draw: AppearanceStrokeDraw) => {
  const joinFactor = draw.join === "miter" ? Math.max(1, draw.miterLimit) : 1;
  const capFactor = draw.cap === "square" ? Math.SQRT2 : 1;

  return draw.width * Math.max(joinFactor, capFactor);
};

const getPathLocalBounds = (
  path: AppearancePath,
  object: AppearanceObject
): Bounds => {
  if (path.bounds) {
    return path.bounds;
  }

  if (path.paintBox) {
    return path.paintBox;
  }

  return (!path.transform && object.paintBox) || EMPTY_BOUNDS;
};
