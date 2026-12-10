import {
  PUNCH_FILE_FORMAT_VERSION,
  type NodeDocument,
  type TextNodeDocument,
} from "@punchpress/punch-schema";

// Paint-ordered nodes to draw plus the v1 file embedded as SVG metadata so
// the export reopens as an editable document.
export interface ExportDocument {
  contents: string;
  nodes: readonly NodeDocument[];
}
import { buildNodeCapabilityGeometry } from "../nodes/node-capabilities";
import { buildSvgExport } from "../nodes/node-svg-export";
import { isDescendantOf } from "../nodes/node-tree";
import { buildVectorRenderGeometry } from "../nodes/vector/vector-render-geometry";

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
    if (node.type === "text" && !fontPromises.has(node.font.postscriptName)) {
      fontPromises.set(node.font.postscriptName, loadFont(node.font));
    }

    const font =
      node.type === "text"
        ? await fontPromises.get(node.font.postscriptName)
        : null;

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

const withDocumentMetadata = (svg, document: ExportDocument) => {
  const metadata = [
    "<metadata>",
    `<punchpress-document version="${PUNCH_FILE_FORMAT_VERSION}">`,
    escapeMetadata(JSON.stringify(JSON.parse(document.contents))),
    "</punchpress-document>",
    "</metadata>",
  ].join("");

  const end = svg.lastIndexOf("</svg>");

  return `${svg.slice(0, end)}${metadata}</svg>`;
};

export const exportDesignDocument = async (
  document: ExportDocument,
  loadFont: (font: TextNodeDocument["font"]) => Promise<unknown>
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
  loadFont: (font: TextNodeDocument["font"]) => Promise<unknown>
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
  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(nodes, geometryById, {
    background: artboard.background,
    height: artboard.height,
    nodeById: getNodeById(document),
    offsetX: artboard.transform.x,
    offsetY: artboard.transform.y,
    width: artboard.width,
  });

  return withDocumentMetadata(svg, document);
};
