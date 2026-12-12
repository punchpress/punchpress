import { format } from "../nodes/primitives/math";
import {
  addClip,
  addMask,
  buildGradient,
  type MakeId,
  opacityAttributes,
  withOpacity,
} from "./appearance-element-defs";
import { resolveDrawPaint } from "./appearance-paint-servers";
import type {
  AppearanceObject,
  AppearancePass,
  AppearancePath,
} from "./appearance-types";
import { buildExtrusions } from "./effects/extrusion";

export interface SvgElement {
  attributes: Readonly<Record<string, string>>;
  children?: readonly SvgElement[];
  key: string;
  rawMarkup?: string;
  tag:
    | "clipPath"
    | "defs"
    | "feComponentTransfer"
    | "feComposite"
    | "feFlood"
    | "feFuncA"
    | "feGaussianBlur"
    | "feImage"
    | "feMerge"
    | "feMergeNode"
    | "feOffset"
    | "filter"
    | "g"
    | "image"
    | "linearGradient"
    | "mask"
    | "path"
    | "rect"
    | "stop"
    | "svg"
    | "use";
}

export const buildAppearanceElements = (
  objects: readonly AppearanceObject[],
  makeId: MakeId,
  { hidden = false }: { hidden?: boolean } = {}
): SvgElement[] => {
  return objects.map((object) => buildObject(object, makeId, hidden));
};

const buildObject = (
  object: AppearanceObject,
  makeId: MakeId,
  hidden: boolean
): SvgElement => {
  const defs = new Map<string, SvgElement>();
  const elements = object.passes.flatMap((pass) => {
    return object.paths.map((path) => {
      return buildPassPath(object, pass, path, makeId, defs);
    });
  });
  if (
    object.extrusions?.length &&
    object.draws.some((draw) => draw.kind === "fill")
  ) {
    elements.unshift(...buildExtrusions(object.paths, object.extrusions));
  }
  const opacity = hidden ? 0 : object.opacity;
  const children = [
    ...(defs.size > 0
      ? [
          {
            attributes: {},
            children: [...defs.values()],
            key: "defs",
            tag: "defs" as const,
          },
        ]
      : []),
  ];

  if (elements.length === 1) {
    const [element] = elements;

    return {
      attributes: {},
      children: [...children, withOpacity(element, opacity)],
      key: object.key,
      tag: "g",
    };
  }

  return {
    attributes: opacityAttributes("opacity", opacity),
    children: [...children, ...elements],
    key: object.key,
    tag: "g",
  };
};

const buildPassPath = (
  object: AppearanceObject,
  pass: AppearancePass,
  path: AppearancePath,
  makeId: MakeId,
  defs: Map<string, SvgElement>
): SvgElement => {
  const { fill, stroke } = pass;
  const resolve = (draw: Parameters<typeof resolveDrawPaint>[1]) => {
    const resolved = resolveDrawPaint(object, draw, path, makeId);

    if (resolved.def) {
      defs.set(resolved.def.id, buildGradient(resolved.def));
    }

    return resolved;
  };
  const attributes: Record<string, string> = {
    d: path.d,
    ...(path.transform ? { transform: path.transform } : {}),
    ...(path.fillRule ? { "fill-rule": path.fillRule } : {}),
  };
  const fillPaint = fill ? resolve(fill) : null;

  attributes.fill = fillPaint ? fillPaint.value : "none";
  Object.assign(
    attributes,
    opacityAttributes("fill-opacity", fillPaint?.opacity ?? 1)
  );

  if (stroke) {
    const strokePaint = resolve(stroke);
    const aligned = stroke.align !== "center";

    Object.assign(attributes, {
      stroke: strokePaint.value,
      ...opacityAttributes("stroke-opacity", strokePaint.opacity),
      "stroke-width": format(aligned ? stroke.width * 2 : stroke.width),
      "stroke-linejoin": stroke.join,
      "stroke-linecap": stroke.cap,
      "stroke-miterlimit": format(stroke.miterLimit),
      ...(fill ? { "paint-order": "fill stroke" } : {}),
    });

    if (stroke.align === "inside") {
      attributes["clip-path"] = `url(#${addClip(path, makeId, object, defs)})`;
    } else if (stroke.align === "outside") {
      attributes.mask = `url(#${addMask(path, makeId, object, defs)})`;
    }
  } else {
    attributes.stroke = "none";
  }

  return {
    attributes,
    key: `${pass.key}:${path.key}`,
    tag: "path",
  };
};
