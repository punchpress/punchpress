import {
  computeNodeSourceHash,
  getLocalFontId,
  serializeNodeToPunchAttributes,
} from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance/appearance-elements";
import { buildEffectFilter } from "../../effects/effect-filter";
import { getPaintUnits } from "../../masks/mask-plan";
import { format } from "../../primitives/math";
import type { ExportContext } from "./export-context";
import {
  type ExportLayer,
  getExportLayer,
  getImageElement,
} from "./export-layer";
import { computeRenderHashFromSvgElements } from "./render-hash";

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

const hasLayerMaskImage = (elements: readonly SvgElement[]): boolean => {
  for (const element of elements) {
    if (element.attributes["punch:role"] === "layer-mask-image") {
      return true;
    }

    if (element.children && hasLayerMaskImage(element.children)) {
      return true;
    }
  }

  return false;
};

const resolveNodeMaskHref = (node, context: ExportContext): string | null => {
  const src = node.mask?.src;
  if (!src) {
    return null;
  }

  return context.resolveAssetHref
    ? context.resolveAssetHref(src, "image/png")
    : src;
};

const resolveSelectionChannels = (node, context: ExportContext) => {
  if (!node.selectionChannels?.length) {
    return undefined;
  }

  return node.selectionChannels.map((channel) => ({
    ...channel,
    src: context.resolveAssetHref
      ? context.resolveAssetHref(channel.src, "image/png")
      : channel.src,
  }));
};

const buildEditableNodeAttrs = (node, context: ExportContext) => {
  const resolvedMaskHref = resolveNodeMaskHref(node, context);
  const inlineMaskHrefInAttr =
    resolvedMaskHref && !resolvedMaskHref.startsWith("data:")
      ? resolvedMaskHref
      : null;
  const fontFile =
    node.type === "text"
      ? (context.fontFilesByFontId?.get(getLocalFontId(node.font)) ?? null)
      : null;
  const attrs = serializeNodeToPunchAttributes(node, {
    fontFile,
    maskHref: inlineMaskHrefInAttr,
    offsetX: context.offsetX,
    offsetY: context.offsetY,
    selectionChannels: resolveSelectionChannels(node, context),
  });
  const sourceHash = computeNodeSourceHash(attrs);
  attrs["punch:source-hash"] = sourceHash;

  return { attrs, resolvedMaskHref, sourceHash };
};

const withStoredMaskAssetIfNeeded = (
  nodeId: string,
  children: SvgElement[],
  resolvedMaskHref: string | null
): SvgElement[] => {
  if (
    !resolvedMaskHref ||
    !resolvedMaskHref.startsWith("data:") ||
    hasLayerMaskImage(children)
  ) {
    return children;
  }

  return [
    defs(`${nodeId}-mask-asset`, [
      {
        attributes: {
          href: resolvedMaskHref,
          "punch:role": "layer-mask-image",
        },
        key: `${nodeId}-mask-image`,
        tag: "image",
      },
    ]),
    ...children,
  ];
};

const paintEditableVectorChildren = (
  vectorNode,
  context: ExportContext
): SvgElement => {
  const pathNodes = context
    .getChildren(vectorNode.id)
    .filter((child) => child.type === "path");
  const childElements = pathNodes.map((pathNode) => {
    const { attrs } = buildEditableNodeAttrs(pathNode, context);
    return group(`${pathNode.id}-vector-child`, attrs, []);
  });

  return group(
    `${vectorNode.id}-vector-children`,
    { display: "none", "punch:role": "vector-children" },
    childElements
  );
};

const paintEditableNode = (node, context: ExportContext): SvgElement[] => {
  const { attrs, resolvedMaskHref, sourceHash } = buildEditableNodeAttrs(
    node,
    context
  );
  const displayAttrs = node.visible === false ? { display: "none" } : {};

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
        group(
          `${node.id}-visual`,
          { "punch:role": "visual" },
          visualChildren
        ),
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

const paintNode = (node, context: ExportContext): SvgElement[] => {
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
  base,
  clipped: readonly any[],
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

  if (context.editable) {
    return [
      group(
        `${base.id}-clip-group`,
        {
          ...(base.opacity < 1 ? { opacity: format(base.opacity) } : {}),
          "punch:role": "clip-group",
        },
        elements
      ),
    ];
  }

  return base.opacity < 1
    ? [group(`${base.id}-clip`, { opacity: format(base.opacity) }, elements)]
    : elements;
};

const wrapEditableClipBase = (
  base,
  baseVisuals: SvgElement[],
  context: ExportContext
): SvgElement[] => {
  const { attrs, resolvedMaskHref } = buildEditableNodeAttrs(base, context);

  if (base.type === "vector") {
    const visualChildren = withStoredMaskAssetIfNeeded(
      base.id,
      baseVisuals,
      resolvedMaskHref
    );
    attrs["punch:render-hash"] = computeRenderHashFromSvgElements(baseVisuals);
    return [
      group(base.id, attrs, [
        group(`${base.id}-visual`, { "punch:role": "visual" }, visualChildren),
        paintEditableVectorChildren(base, context),
      ]),
    ];
  }

  if (base.type !== "group" && base.type !== "artboard") {
    attrs["punch:render-hash"] = computeRenderHashFromSvgElements(baseVisuals);
  }

  return [
    group(
      base.id,
      attrs,
      withStoredMaskAssetIfNeeded(base.id, baseVisuals, resolvedMaskHref)
    ),
  ];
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
