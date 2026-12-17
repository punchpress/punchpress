import {
  type ArtboardNodeDocument,
  PUNCH_SVG_COMMENT,
  PUNCH_SVG_FORMAT_VERSION,
  PUNCH_SVG_NAMESPACE,
} from "@punchpress/punch-schema";
import { createPaintIdAllocator, serializeSvgElements } from "../../appearance";
import { ARTBOARD_HEIGHT, ARTBOARD_WIDTH } from "../../constants";
import { format } from "../../math";
import { createOutputInkReader, getDocumentInkSource } from "../../nodes";
import type { BakedNodeVisual, ExportContext } from "./export-context";
import { paintChildren } from "./paint-export-tree";

export interface BuildSvgExportOptions {
  background?: string | null;
  commentsJson?: string | null;
  editable?: boolean;
  fallbackVisuals?: ReadonlyMap<string, BakedNodeVisual>;
  fontFilesByFontId?: ReadonlyMap<string, string>;
  frameNode?: ArtboardNodeDocument | null;
  height?: number;
  offsetX?: number;
  offsetY?: number;
  resolveAssetHref?: (src: string, mimeType?: string) => string;
  role?: "pasteboard";
  rootOrder?: string;
  rootId: string;
  rootNodes?: readonly any[];
  width?: number;
}

const XML_ATTR_ESCAPE_RE = /[&"<>\r\n\t]/;

const escapeAttr = (value: string) => {
  if (!XML_ATTR_ESCAPE_RE.test(value)) {
    return value;
  }

  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;")
    .replaceAll("\n", "&#10;")
    .replaceAll("\t", "&#9;");
};

const formatAttrs = (attrs: Record<string, string>) => {
  return Object.entries(attrs)
    .map(([key, value]) => ` ${key}="${escapeAttr(value)}"`)
    .join("");
};

export const buildSvgExport = (
  nodes: readonly any[],
  geometryById: Map<string, any>,
  options: BuildSvgExportOptions
) => {
  const width = options.width ?? ARTBOARD_WIDTH;
  const height = options.height ?? ARTBOARD_HEIGHT;
  const background =
    options.background === undefined ? "#2d2d2d" : options.background;
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map<string, any[]>();

  for (const node of nodes) {
    const siblings = childrenByParent.get(node.parentId) ?? [];
    siblings.push(node);
    childrenByParent.set(node.parentId, siblings);
  }

  const getNode = (nodeId: string) => nodeById.get(nodeId);
  const getChildren = (parentId: string) =>
    childrenByParent.get(parentId) ?? [];
  const inkSource = getDocumentInkSource(nodes, geometryById, getNode);
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const context: ExportContext = {
    editable: options.editable,
    paintFrameBackgrounds: Boolean(options.rootNodes),
    fallbackVisuals: options.fallbackVisuals,
    fontFilesByFontId: options.fontFilesByFontId,
    geometryById,
    getChildren,
    getNode,
    inkSource,
    makeId: createPaintIdAllocator(),
    offsetX,
    offsetY,
    paintChildren: (parentId, current) =>
      paintChildren(childrenByParent.get(parentId) ?? [], current),
    readInk: createOutputInkReader(inkSource),
    resolveAssetHref: options.resolveAssetHref,
  };

  let paintedRootElements;
  if (options.frameNode) {
    paintedRootElements = context.paintChildren(options.frameNode.id, context);
  } else if (options.rootNodes) {
    paintedRootElements = paintChildren(options.rootNodes, context);
  } else if (nodeById.has(options.rootId)) {
    paintedRootElements = paintChildren(
      [nodeById.get(options.rootId)],
      context
    );
  } else {
    paintedRootElements = context.paintChildren(options.rootId, context);
  }

  const backgroundMarkup = background
    ? `<rect${options.editable ? ' punch:role="background"' : ""} width="${format(width)}" height="${format(height)}" fill="${escapeAttr(background)}"/>`
    : "";
  const body = `${backgroundMarkup}${serializeSvgElements(paintedRootElements)}`;

  const rootAttrs: Record<string, string> = {
    xmlns: "http://www.w3.org/2000/svg",
  };

  if (options.editable) {
    rootAttrs["xmlns:punch"] = PUNCH_SVG_NAMESPACE;
  }

  rootAttrs.width = format(width);
  rootAttrs.height = format(height);
  rootAttrs.viewBox = `0 0 ${format(width)} ${format(height)}`;

  if (options.editable) {
    rootAttrs["punch:format"] = PUNCH_SVG_FORMAT_VERSION;

    if (options.frameNode) {
      const frameNode = options.frameNode;
      rootAttrs["punch:frame-id"] = frameNode.id;
      if (frameNode.layerColor)
        rootAttrs["punch:layer-color"] = frameNode.layerColor;
      rootAttrs["punch:frame-name"] = frameNode.name;
      rootAttrs["punch:frame-x"] = format(frameNode.transform.x);
      rootAttrs["punch:frame-y"] = format(frameNode.transform.y);
      rootAttrs["punch:frame-background"] = frameNode.background ?? "none";
      rootAttrs["punch:frame-locked"] = frameNode.locked ? "true" : "false";

      const frameOpacity = frameNode.opacity ?? 1;
      if (frameOpacity !== 1) {
        rootAttrs["punch:frame-opacity"] = format(frameOpacity);
      }

      if (frameNode.visible === false) {
        rootAttrs["punch:frame-visible"] = "false";
      }

      if (frameNode.selectionChannels?.length) {
        const channels = frameNode.selectionChannels.map((channel) => ({
          ...channel,
          src: options.resolveAssetHref
            ? options.resolveAssetHref(channel.src, "image/png")
            : channel.src,
        }));
        rootAttrs["punch:selection-channels"] = JSON.stringify(channels);
      }
    } else {
      if (options.role) {
        rootAttrs["punch:role"] = options.role;
        if (options.rootOrder)
          rootAttrs["punch:root-order"] = options.rootOrder;
      }

      if (offsetX !== 0) {
        rootAttrs["punch:offset-x"] = format(offsetX);
      }

      if (offsetY !== 0) {
        rootAttrs["punch:offset-y"] = format(offsetY);
      }
    }

    if (options.commentsJson) {
      rootAttrs["punch:comments"] = options.commentsJson;
    }
  }

  const header = options.editable
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<!--${PUNCH_SVG_COMMENT}-->\n`
    : '<?xml version="1.0" encoding="UTF-8"?>\n';

  return `${header}<svg${formatAttrs(rootAttrs)}>${body}</svg>`;
};
