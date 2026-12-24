import type { NodeDocument } from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance";
import { format } from "../../math";
import {
  createSvgDefs as defs,
  createSvgGroup as group,
  wrapEditableClipBase,
} from "./editable-export-helpers";
import type { ExportContext } from "./export-context";
import { type ExportLayer, getExportLayer } from "./export-layer";

export interface ClipGroupCallbacks {
  compositeLayer: (
    layer: ExportLayer,
    context: ExportContext,
    options?: { opacity?: number; shadowsOnly?: boolean }
  ) => SvgElement[];
  frame: (layer: ExportLayer, children: SvgElement[]) => SvgElement[];
  paintEditableNode: (
    node: NodeDocument,
    context: ExportContext
  ) => SvgElement[];
  paintNode: (node: NodeDocument, context: ExportContext) => SvgElement[];
}

const reference = (id: string): SvgElement => ({
  attributes: { href: `#${id}` },
  key: `${id}-use`,
  tag: "use",
});

export const paintClipGroup = (
  base: NodeDocument,
  clipped: readonly NodeDocument[],
  context: ExportContext,
  callbacks: ClipGroupCallbacks
): SvgElement[] => {
  const { compositeLayer, frame, paintEditableNode, paintNode } = callbacks;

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

  const stack = clipped.flatMap((node) => {
    const rendered = paintNode(node, context);
    const mode = "blendMode" in node ? node.blendMode : undefined;
    if (!mode || !rendered.length) return rendered;
    if (context.editable) {
      rendered[0].attributes = {
        ...rendered[0].attributes,
        style: "mix-blend-mode:" + mode,
      };
      return rendered;
    }
    return [
      group(node.id + "-blend", { style: "mix-blend-mode:" + mode }, rendered),
    ];
  });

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
      // WARNING: Chromium draws an feImage element reference at the filter region's origin. This shift undoes that; without it clipped layers move (2026-12).
      group(
        "shift",
        { transform: `translate(${format(-x)} ${format(-y)})` },
        wrappedBaseVisuals
      ),
    ]
  );
  const definitions = [baseCopy, atop];
  if (
    clipped.some(
      (node) => "blendMode" in node && node.blendMode && node.visible
    )
  ) {
    const opaqueId = context.makeId(JSON.stringify(["opaque", base.id]));
    definitions.push({
      tag: "filter",
      key: opaqueId,
      attributes: { id: opaqueId, "color-interpolation-filters": "sRGB" },
      children: [
        {
          tag: "feComponentTransfer",
          key: "opaque",
          attributes: {},
          children: [
            {
              tag: "feFuncA",
              key: "alpha",
              attributes: { type: "linear", slope: "0", intercept: "1" },
            },
          ],
        },
      ],
    });
    stack.unshift(
      group(
        base.id + "-backdrop",
        {
          transform: "translate(" + x + " " + y + ")",
          filter: "url(#" + opaqueId + ")",
          ...(context.editable ? { "punch:role": "clip-backdrop" } : {}),
        },
        [reference(baseId)]
      )
    );
  }
  const elements = [
    defs(atopId + "-defs", definitions),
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
