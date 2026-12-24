import { format } from "../../math";
import type { SvgElement } from "../appearance-elements";
import type { Bounds } from "../appearance-types";
import type { DropShadow, Effect } from "./effect-model";

export interface EffectPresentation {
  effects: readonly DropShadow[];
  ink: Bounds;
}

const presentations = new WeakMap<
  readonly Effect[],
  WeakMap<Bounds, EffectPresentation | null>
>();

export const getEffectPresentation = (
  effects: readonly Effect[],
  ink: Bounds | null
): EffectPresentation | null => {
  if (!ink || effects.length === 0) {
    return null;
  }

  let byInk = presentations.get(effects);

  if (!byInk) {
    byInk = new WeakMap();
    presentations.set(effects, byInk);
  }

  if (byInk.has(ink)) {
    return byInk.get(ink) ?? null;
  }

  const active = effects.filter((effect): effect is DropShadow => {
    return (
      effect.kind === "drop-shadow" && effect.enabled && effect.opacity > 0
    );
  });
  const presentation = active.length > 0 ? { effects: active, ink } : null;

  byInk.set(ink, presentation);

  return presentation;
};

export const buildEffectFilter = (
  { effects, ink }: EffectPresentation,
  id: string,
  { shadowsOnly = false }: { shadowsOnly?: boolean } = {}
): SvgElement => {
  const region = getEffectRegion(effects, ink);
  const primitives: SvgElement[] = [];

  for (const [index, effect] of effects.entries()) {
    const offset = `o${index}`;
    const source = effect.blur > 0 ? `b${index}` : offset;

    primitives.push({
      attributes: {
        dx: format(effect.x),
        dy: format(effect.y),
        in: "SourceAlpha",
        result: offset,
      },
      key: offset,
      tag: "feOffset",
    });

    if (effect.blur > 0) {
      primitives.push({
        attributes: {
          in: offset,
          result: source,
          stdDeviation: format(effect.blur / 2),
        },
        key: source,
        tag: "feGaussianBlur",
      });
    }

    primitives.push(
      {
        attributes: {
          "flood-color": effect.color,
          ...(effect.opacity < 1
            ? { "flood-opacity": format(effect.opacity) }
            : {}),
          result: `c${index}`,
        },
        key: `c${index}`,
        tag: "feFlood",
      },
      {
        attributes: {
          in: `c${index}`,
          in2: source,
          operator: "in",
          result: `s${index}`,
        },
        key: `s${index}`,
        tag: "feComposite",
      }
    );
  }

  primitives.push({
    attributes: {},
    children: [
      ...effects.map((_, index) => ({
        attributes: { in: `s${index}` },
        key: `m${index}`,
        tag: "feMergeNode" as const,
      })),
      ...(shadowsOnly
        ? []
        : [
            {
              attributes: { in: "SourceGraphic" },
              key: "source",
              tag: "feMergeNode" as const,
            },
          ]),
    ],
    key: "merge",
    tag: "feMerge",
  });

  return {
    attributes: {
      "color-interpolation-filters": "sRGB",
      // WARNING: Keep this region in userSpaceOnUse numbers. Group wrappers are zero-size boxes, so a percentage region is empty and shadows vanish (2026-10).
      filterUnits: "userSpaceOnUse",
      height: format(region.height),
      id,
      primitiveUnits: "userSpaceOnUse",
      width: format(region.width),
      x: format(region.minX),
      y: format(region.minY),
    },
    children: primitives,
    key: id,
    tag: "filter",
  };
};

export const getEffectRegion = (
  effects: readonly Effect[],
  ink: Bounds
): Bounds => {
  let minX = ink.minX;
  let minY = ink.minY;
  let maxX = ink.maxX;
  let maxY = ink.maxY;

  for (const effect of effects) {
    const support = effect.kind === "drop-shadow" ? 2 * effect.blur + 1 : 0;

    minX = Math.min(minX, ink.minX + effect.x - support);
    minY = Math.min(minY, ink.minY + effect.y - support);
    maxX = Math.max(maxX, ink.maxX + effect.x + support);
    maxY = Math.max(maxY, ink.maxY + effect.y + support);
  }

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};
