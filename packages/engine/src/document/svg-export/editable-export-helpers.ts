import {
  computeNodeSourceHash,
  getLocalFontId,
  type NodeDocument,
  type PathNodeDocument,
  serializeNodeToPunchAttributes,
  type VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { SvgElement } from "../../appearance/appearance-elements";
import type { ExportContext } from "./export-context";
import { computeRenderHashFromSvgElements } from "./render-hash";

export const createSvgDefs = (
  key: string,
  children: SvgElement[]
): SvgElement => ({
  attributes: {},
  children,
  key,
  tag: "defs",
});

export const createSvgGroup = (
  key: string,
  attributes: Record<string, string>,
  children: readonly SvgElement[]
): SvgElement => ({ attributes, children, key, tag: "g" });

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

const resolveNodeMaskHref = (
  node: NodeDocument,
  context: ExportContext
): string | null => {
  const src = "mask" in node ? node.mask?.src : undefined;
  if (!src) {
    return null;
  }

  return context.resolveAssetHref
    ? context.resolveAssetHref(src, "image/png")
    : src;
};

const resolveSelectionChannels = (
  node: NodeDocument,
  context: ExportContext
) => {
  const channels =
    "selectionChannels" in node ? node.selectionChannels : undefined;
  if (!channels?.length) {
    return undefined;
  }

  return channels.map((channel) => ({
    ...channel,
    src: context.resolveAssetHref
      ? context.resolveAssetHref(channel.src, "image/png")
      : channel.src,
  }));
};

export const buildEditableNodeAttrs = (
  node: NodeDocument,
  context: ExportContext
) => {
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

export const withStoredMaskAssetIfNeeded = (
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
    createSvgDefs(`${nodeId}-mask-asset`, [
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

export const paintEditableVectorChildren = (
  vectorNode: VectorNodeDocument,
  context: ExportContext
): SvgElement => {
  const pathNodes = (
    context.getChildren(vectorNode.id) as NodeDocument[]
  ).filter((child): child is PathNodeDocument => child.type === "path");
  const childElements = pathNodes.map((pathNode) => {
    const { attrs } = buildEditableNodeAttrs(pathNode, context);
    return createSvgGroup(`${pathNode.id}-vector-child`, attrs, []);
  });

  return createSvgGroup(
    `${vectorNode.id}-vector-children`,
    { display: "none", "punch:role": "vector-children" },
    childElements
  );
};

export const wrapEditableClipBase = (
  base: NodeDocument,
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
      createSvgGroup(base.id, attrs, [
        createSvgGroup(
          `${base.id}-visual`,
          { "punch:role": "visual" },
          visualChildren
        ),
        paintEditableVectorChildren(base, context),
      ]),
    ];
  }

  if (base.type !== "group" && base.type !== "artboard") {
    attrs["punch:render-hash"] = computeRenderHashFromSvgElements(baseVisuals);
  }

  return [
    createSvgGroup(
      base.id,
      attrs,
      withStoredMaskAssetIfNeeded(base.id, baseVisuals, resolvedMaskHref)
    ),
  ];
};
