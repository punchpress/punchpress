import type { NodeDocument } from "@punchpress/punch-schema";
import {
  buildEffectFilter,
  getPaintUnits,
  type SvgElement,
} from "../../appearance";
import { format } from "../../math";
import {
  buildEditableNodeAttrs,
  createSvgDefs as defs,
  createSvgGroup as group,
  paintEditableVectorChildren,
  withStoredMaskAssetIfNeeded,
} from "./editable-export-helpers";
import type { ExportContext } from "./export-context";
import {
  type ExportLayer,
  getExportLayer,
  getImageElement,
} from "./export-layer";
import { paintClipGroup } from "./paint-clip-group";
import { computeRenderHashFromSvgElements } from "./render-hash";

type PaintUnitEntry =
  | { base: NodeDocument; clipped: NodeDocument[]; kind: "clip" }
  | { kind: "node"; node: NodeDocument };

export const paintChildren = (
  siblings: readonly NodeDocument[],
  context: ExportContext
): SvgElement[] => {
  return (getPaintUnits(siblings) as PaintUnitEntry[]).flatMap((unit) => {
    const elements =
      unit.kind === "clip"
        ? paintClipGroup(unit.base, unit.clipped, context, {
            compositeLayer,
            frame,
            paintEditableNode,
            paintNode,
          })
        : paintNode(unit.node, context);
    const node = unit.kind === "clip" ? unit.base : unit.node;
    const mode = "blendMode" in node ? node.blendMode : undefined;
    if (!mode || !elements.length) return elements;
    const style = "mix-blend-mode:" + mode;
    if (elements.length === 1 && elements[0].tag === "g") {
      elements[0].attributes = { ...elements[0].attributes, style };
      return elements;
    }
    return [group(node.id + "-blend", { style }, elements)];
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

const frame = (layer: ExportLayer, children: SvgElement[]) => {
  return layer.frame
    ? [group(`${layer.key}-frame`, { transform: layer.frame }, children)]
    : children;
};
