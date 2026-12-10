import type { SvgElement } from "../../appearance/appearance-elements";
import { buildEffectFilter } from "../../effects/effect-filter";
import { getPaintUnits } from "../../masks/mask-plan";
import { format } from "../../primitives/math";
import type { ExportContext } from "./export-context";
import { type ExportLayer, getExportLayer } from "./export-layer";

// Paints a parent's children bottom to top. Containers recurse through
// `paintChildren`, so groups, masks, and clip groups keep their structure.
export const paintChildren = (
  siblings: readonly any[],
  context: ExportContext
): SvgElement[] => {
  return getPaintUnits(siblings).flatMap((unit) => {
    return unit.kind === "clip"
      ? paintClipGroup(unit.base, unit.clipped, context)
      : paintNode(unit.node, context);
  });
};

const paintNode = (node, context: ExportContext): SvgElement[] => {
  if (node.visible === false) {
    return [];
  }

  const layer = getExportLayer(node, context);
  return layer ? compositeLayer(layer, context) : [];
};

// Content, then its shadows (filter), then opacity, placed by the frame.
const compositeLayer = (
  layer: ExportLayer,
  context: ExportContext,
  { opacity = layer.opacity, shadowsOnly = false } = {}
): SvgElement[] => {
  let elements = layer.content;

  if (layer.effects) {
    const filterId = context.makeId(JSON.stringify(["filter", layer.key]));
    elements = [
      defs(`${filterId}-defs`, [
        buildEffectFilter(layer.effects, filterId, { shadowsOnly }),
      ]),
      group(`${filterId}-owner`, { filter: `url(#${filterId})` }, elements),
    ];
  }

  if (opacity < 1) {
    elements = [
      group(`${layer.key}-opacity`, { opacity: format(opacity) }, elements),
    ];
  }

  return frame(layer, elements);
};

// Photoshop clipping: the clipped stack composites source-atop onto the
// base's masked content (not its shadows), so the group's alpha is exactly
// the base's: out = A·αb + B·(1 - αA). The base content is written once, in
// defs: the atop filter reads it through feImage, and its shadows paint
// underneath from a <use> of it. Base opacity applies to the whole group.
// Chromium places an feImage element reference at its subregion origin, so
// the referenced copy is shifted back.
const paintClipGroup = (
  base,
  clipped: readonly any[],
  context: ExportContext
): SvgElement[] => {
  if (base.visible === false || base.type === "empty") {
    return [];
  }

  const layer = getExportLayer(base, context);
  const ink = context.readInk(base.id);

  if (!(layer && ink)) {
    return [];
  }

  const stack = clipped.flatMap((node) => paintNode(node, context));

  if (stack.length === 0) {
    return compositeLayer(layer, context);
  }

  const baseId = context.makeId(JSON.stringify(["clip-base", base.id]));
  const contentId = context.makeId(JSON.stringify(["clip-content", base.id]));
  const atopId = context.makeId(JSON.stringify(["clip-atop", base.id]));
  const x = Math.floor(ink.minX - context.offsetX) - 1;
  const y = Math.floor(ink.minY - context.offsetY) - 1;
  const region = {
    height: format(Math.ceil(ink.height) + 3),
    width: format(Math.ceil(ink.width) + 3),
    x: format(x),
    y: format(y),
  };
  const shadows = layer.effects
    ? compositeLayer({ ...layer, content: [reference(contentId)] }, context, {
        opacity: 1,
        shadowsOnly: true,
      })
    : [];
  const atop: SvgElement = {
    attributes: {
      "color-interpolation-filters": "sRGB",
      filterUnits: "userSpaceOnUse",
      id: atopId,
      primitiveUnits: "userSpaceOnUse",
      ...region,
    },
    children: [
      {
        attributes: { href: `#${baseId}`, ...region, result: "base" },
        key: "base",
        tag: "feImage",
      },
      {
        attributes: { in: "SourceGraphic", in2: "base", operator: "atop" },
        key: "atop",
        tag: "feComposite",
      },
    ],
    key: atopId,
    tag: "filter",
  };
  const baseCopy = group(baseId, { id: baseId }, [
    group(
      "shift",
      { transform: `translate(${format(-x)} ${format(-y)})` },
      frame(layer, [group(contentId, { id: contentId }, layer.content)])
    ),
  ]);
  const elements = [
    defs(`${atopId}-defs`, [baseCopy, atop]),
    ...shadows,
    group(`${atopId}-stack`, { filter: `url(#${atopId})` }, stack),
  ];

  return base.opacity < 1
    ? [group(`${base.id}-clip`, { opacity: format(base.opacity) }, elements)]
    : elements;
};

const frame = (layer: ExportLayer, children: SvgElement[]) => {
  return layer.frame
    ? [group(`${layer.key}-frame`, { transform: layer.frame }, children)]
    : children;
};

const reference = (id: string): SvgElement => ({
  attributes: { href: `#${id}` },
  key: `${id}-use`,
  tag: "use",
});

const defs = (key: string, children: SvgElement[]): SvgElement => ({
  attributes: {},
  children,
  key,
  tag: "defs",
});

const group = (
  key: string,
  attributes: Record<string, string>,
  children: readonly SvgElement[]
): SvgElement => ({ attributes, children, key, tag: "g" });
