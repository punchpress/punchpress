import type { NodeDocument } from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance/appearance-elements";
import { buildEffectFilter } from "../../appearance/effects/effect-filter";
import { getPaintUnits } from "../../appearance/masks/mask-plan";
import { format } from "../../nodes/primitives/math";
import {
  buildEditableNodeAttrs,
  createSvgDefs as defs,
  createSvgGroup as group,
  paintEditableVectorChildren,
  withStoredMaskAssetIfNeeded,
  wrapEditableClipBase,
} from "./editable-export-helpers";
import type { ExportContext } from "./export-context";
import {
  type ExportLayer,
  getExportLayer,
  getImageElement,
} from "./export-layer";
import { computeRenderHashFromSvgElements } from "./render-hash";

type PaintUnitEntry =
  | { base: NodeDocument; clipped: NodeDocument[]; kind: "clip" }
  | { kind: "node"; node: NodeDocument };

// Paints a parent's children bottom to top. Containers recurse through
// `paintChildren`, so groups, masks, and clip groups keep their structure.
export const paintChildren = (
  siblings: readonly NodeDocument[],
  context: ExportContext
): SvgElement[] => {
  return (getPaintUnits(siblings) as PaintUnitEntry[]).flatMap((unit) => {
    return unit.kind === "clip"
      ? paintClipGroup(unit.base, unit.clipped, context)
      : paintNode(unit.node, context);
  });
};

const paintEditableNode = (
  node: NodeDocument,
  context: ExportContext
): SvgElement[] => {
  const { attrs, resolvedMaskHref, sourceHash } = buildEditableNodeAttrs(
    node,
    context
  );
  const displayAttrs: Record<string, string> =
    node.visible === false ? { display: "none" } : {};

  if (node.type === "empty") {
    return [group(node.id, { ...attrs, ...displayAttrs }, [])];
  }

  const layer = getExportLayer(node, context);

  if (node.type === "group" || node.type === "artboard") {
    const content = layer ? compositeLayer(layer, context) : [];
    const finalChildren = withStoredMaskAssetIfNeeded(
      node.id,
      content,
      resolvedMaskHref
    );
    return [group(node.id, { ...attrs, ...displayAttrs }, finalChildren)];
  }

  if (node.type === "vector") {
    const visualElements = layer ? compositeLayer(layer, context) : [];
    const visualChildren = withStoredMaskAssetIfNeeded(
      node.id,
      visualElements,
      resolvedMaskHref
    );
    if (visualElements.length > 0) {
      attrs["punch:render-hash"] =
        computeRenderHashFromSvgElements(visualElements);
    }

    return [
      group(node.id, { ...attrs, ...displayAttrs }, [
        group(`${node.id}-visual`, { "punch:role": "visual" }, visualChildren),
        paintEditableVectorChildren(node, context),
      ]),
    ];
  }

  if (node.type === "text" && !layer) {
    const fallback = context.fallbackVisuals?.get(node.id);
    const preservedChildren: SvgElement[] =
      fallback && fallback.sourceHash === sourceHash && fallback.markup
        ? [
            {
              attributes: {},
              key: `${node.id}-preserved`,
              rawMarkup: fallback.markup,
              tag: "g",
            },
          ]
        : [];

    if (fallback && fallback.sourceHash === sourceHash && fallback.renderHash) {
      attrs["punch:render-hash"] = fallback.renderHash;
    }

    const finalChildren = withStoredMaskAssetIfNeeded(
      node.id,
      preservedChildren,
      resolvedMaskHref
    );
    return [group(node.id, { ...attrs, ...displayAttrs }, finalChildren)];
  }

  let visualElements = layer ? compositeLayer(layer, context) : [];

  if (node.type === "image" && visualElements.length === 0) {
    visualElements = [getImageElement(node, context)];
  }

  if (visualElements.length > 0) {
    attrs["punch:render-hash"] =
      computeRenderHashFromSvgElements(visualElements);
  }

  const finalChildren = withStoredMaskAssetIfNeeded(
    node.id,
    visualElements,
    resolvedMaskHref
  );

  return [group(node.id, { ...attrs, ...displayAttrs }, finalChildren)];
};

const paintNode = (
  node: NodeDocument,
  context: ExportContext
): SvgElement[] => {
  if (context.editable) {
    return paintEditableNode(node, context);
  }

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
      group(
        `${filterId}-owner`,
        {
          filter: `url(#${filterId})`,
          ...(context.editable ? { "punch:role": "effects" } : {}),
        },
        elements
      ),
    ];
  }

  if (opacity < 1) {
    elements = [
      group(
        `${layer.key}-opacity`,
        {
          opacity: format(opacity),
          ...(context.editable ? { "punch:role": "opacity" } : {}),
        },
        elements
      ),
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
  base: NodeDocument,
  clipped: readonly NodeDocument[],
  context: ExportContext
): SvgElement[] => {
  if (base.visible === false || base.type === "empty") {
    return context.editable
      ? [
          ...paintEditableNode(base, context),
          group(
            `${base.id}-hidden-clipped`,
            { display: "none", "punch:role": "clip-stack" },
            clipped.flatMap((node) => paintEditableNode(node, context))
          ),
        ]
      : [];
  }

  const layer = getExportLayer(base, context);
  const ink = context.readInk(base.id);

  if (!(layer && ink)) {
    return context.editable
      ? [
          ...paintEditableNode(base, context),
          group(
            `${base.id}-hidden-clipped`,
            { display: "none", "punch:role": "clip-stack" },
            clipped.flatMap((node) => paintEditableNode(node, context))
          ),
        ]
      : [];
  }

  const hasVisibleClipped = clipped.some((node) => node.visible !== false);

  if (!hasVisibleClipped) {
    return context.editable
      ? [
          ...paintEditableNode(base, context),
          ...clipped.flatMap((node) => paintEditableNode(node, context)),
        ]
      : compositeLayer(layer, context);
  }

  const stack = clipped.flatMap((node) => paintNode(node, context));

  if (stack.length === 0) {
    return context.editable
      ? paintEditableNode(base, context)
      : compositeLayer(layer, context);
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
  const baseVisuals = frame(layer, [
    group(contentId, { id: contentId }, layer.content),
  ]);
  const wrappedBaseVisuals = context.editable
    ? wrapEditableClipBase(base, baseVisuals, context)
    : baseVisuals;
  const baseCopy = group(
    baseId,
    {
      id: baseId,
      ...(context.editable ? { "punch:role": "clip-base" } : {}),
    },
    [
      group(
        "shift",
        { transform: `translate(${format(-x)} ${format(-y)})` },
        wrappedBaseVisuals
      ),
    ]
  );
  const elements = [
    defs(`${atopId}-defs`, [baseCopy, atop]),
    ...shadows,
    group(
      `${atopId}-stack`,
      {
        filter: `url(#${atopId})`,
        ...(context.editable ? { "punch:role": "clip-stack" } : {}),
      },
      stack
    ),
  ];

  const baseOpacity = ("opacity" in base ? base.opacity : undefined) ?? 1;

  if (context.editable) {
    return [
      group(
        `${base.id}-clip-group`,
        {
          ...(baseOpacity < 1 ? { opacity: format(baseOpacity) } : {}),
          "punch:role": "clip-group",
        },
        elements
      ),
    ];
  }

  return baseOpacity < 1
    ? [group(`${base.id}-clip`, { opacity: format(baseOpacity) }, elements)]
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
