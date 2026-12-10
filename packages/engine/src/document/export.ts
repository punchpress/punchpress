import {
  getFontFaceKey,
  getFontFaceKeyId,
  type NodeDocument,
  PUNCH_FILE_FORMAT_VERSION,
  type TextNodeDocument,
} from "@punchpress/punch-schema";

// Paint-ordered nodes to draw plus the v1 file embedded as SVG metadata so
// the export reopens as an editable document.
export interface ExportDocument {
  contents: string;
  nodes: readonly NodeDocument[];
}

export interface ExportRegion {
  height: number;
  width: number;
  x: number;
  y: number;
}

type LoadExportFont = (font: TextNodeDocument["font"]) => Promise<unknown>;

interface SvgExportOptions {
  // Off for pixel output: the metadata copy of the file repeats every raster.
  metadata?: boolean;
  // Crop box relative to the artboard's top-left.
  region?: ExportRegion;
}

import { buildNodeCapabilityGeometry } from "../nodes/node-capabilities";
import { buildSvgExport } from "../nodes/node-svg-export";
import { isDescendantOf } from "../nodes/node-tree";
import { buildVectorRenderGeometry } from "../nodes/vector/vector-render-geometry";
import {
  createOutputInkReader,
  getDocumentInkSource,
} from "../render-tree/output-ink";

const escapeMetadata = (value: string) => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
};

const isNodeVisibleForExport = (document, node) => {
  if (node.visible === false) {
    return false;
  }

  return !document.nodes.some((ancestorNode) => {
    return (
      ancestorNode.id !== node.id &&
      ancestorNode.visible === false &&
      isDescendantOf(document.nodes, node.id, ancestorNode.id)
    );
  });
};

const shouldExportNode = (document, node) => {
  if (node.type === "group" || node.visible === false) {
    return false;
  }

  if (
    node.type === "path" &&
    document.nodes.find((parentNode) => parentNode.id === node.parentId)
      ?.type === "vector"
  ) {
    return false;
  }

  return isNodeVisibleForExport(document, node);
};

const getNodeOpacity = (node) => {
  return typeof node.opacity === "number" ? node.opacity : 1;
};

const getNodeById = (document) => {
  return new Map<string, unknown>(
    document.nodes.map((node) => [node.id, node])
  );
};

const buildGeometryById = async (document, loadFont) => {
  const fontPromises = new Map<string, ReturnType<typeof loadFont>>();
  const geometryById = new Map();

  for (const node of document.nodes) {
    const fontKey =
      node.type === "text" ? getFontFaceKeyId(getFontFaceKey(node.font)) : null;

    if (fontKey && !fontPromises.has(fontKey)) {
      fontPromises.set(fontKey, loadFont(node.font));
    }

    const font = fontKey ? await fontPromises.get(fontKey) : null;

    if (node.type === "vector") {
      continue;
    }

    geometryById.set(node.id, buildNodeCapabilityGeometry(node, font));
  }

  for (const node of document.nodes) {
    if (node.type !== "vector") {
      continue;
    }

    const childPathNodes = document.nodes.filter((childNode) => {
      return childNode.parentId === node.id && childNode.type === "path";
    });

    geometryById.set(
      node.id,
      buildVectorRenderGeometry(node, childPathNodes, (pathNode) => {
        return geometryById.get(pathNode.id) || null;
      })
    );
  }

  return geometryById;
};

const withDocumentMetadata = (
  svg,
  document: ExportDocument,
  metadata = true
) => {
  if (!metadata) {
    return svg;
  }

  const markup = [
    "<metadata>",
    `<punchpress-document version="${PUNCH_FILE_FORMAT_VERSION}">`,
    escapeMetadata(JSON.stringify(JSON.parse(document.contents))),
    "</punchpress-document>",
    "</metadata>",
  ].join("");

  // Raster layers nest their own <svg>, so the root closes last.
  const rootClose = svg.lastIndexOf("</svg>");
  return `${svg.slice(0, rootClose)}${markup}${svg.slice(rootClose)}`;
};

export const exportDesignDocument = async (
  document: ExportDocument,
  loadFont: LoadExportFont
) => {
  const nodes = document.nodes.filter((node) =>
    shouldExportNode(document, node)
  );
  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(nodes, geometryById, {
    nodeById: getNodeById(document),
  });

  return withDocumentMetadata(svg, document);
};

export const exportArtboardSvg = async (
  document: ExportDocument,
  artboardId: string,
  loadFont: LoadExportFont,
  options: SvgExportOptions = {}
) => {
  const artboard = document.nodes.find((node) => node.id === artboardId);

  if (artboard?.type !== "artboard") {
    return null;
  }

  const nodes = document.nodes.filter((node) => {
    return (
      node.id !== artboard.id &&
      isDescendantOf(document.nodes, node.id, artboard.id) &&
      shouldExportNode(document, node)
    );
  });
  const region = options.region ?? {
    height: artboard.height,
    width: artboard.width,
    x: 0,
    y: 0,
  };
  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(nodes, geometryById, {
    background: artboard.background,
    height: region.height,
    nodeById: getNodeById(document),
    offsetX: artboard.transform.x + region.x,
    offsetY: artboard.transform.y + region.y,
    width: region.width,
  });

  return withDocumentMetadata(svg, document, options.metadata);
};

// Every visible node over a document-space box, on a transparent background.
export const exportRegionSvg = async (
  document: ExportDocument,
  region: ExportRegion,
  loadFont: LoadExportFont,
  options: Pick<SvgExportOptions, "metadata"> = {}
) => {
  const nodes = document.nodes.filter((node) =>
    shouldExportNode(document, node)
  );
  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(nodes, geometryById, {
    background: null,
    height: region.height,
    nodeById: getNodeById(document),
    offsetX: region.x,
    offsetY: region.y,
    width: region.width,
  });

  return withDocumentMetadata(svg, document, options.metadata);
};

// A node's drawn ink in document space: rotation, effects, and a group's
// visible children included.
export const getNodeExportBounds = async (
  document: ExportDocument,
  nodeId: string,
  loadFont: LoadExportFont
): Promise<ExportRegion | null> => {
  const node = document.nodes.find((candidate) => candidate.id === nodeId);

  if (!node) {
    return null;
  }

  if (node.type === "artboard") {
    return {
      height: node.height,
      width: node.width,
      x: node.transform.x,
      y: node.transform.y,
    };
  }

  const nodeById = getNodeById(document);
  const geometryById = await buildGeometryById(document, loadFont);
  const ink = createOutputInkReader(
    getDocumentInkSource(document.nodes, geometryById, (id) => nodeById.get(id))
  )(node.id);

  return ink
    ? {
        height: ink.maxY - ink.minY,
        width: ink.maxX - ink.minX,
        x: ink.minX,
        y: ink.minY,
      }
    : null;
};
