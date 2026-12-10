import {
  PUNCH_FILE_FORMAT_VERSION,
  ROOT_PARENT_ID,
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
import { buildSvgExport } from "./svg-export/svg-export";
import { buildVectorRenderGeometry } from "../nodes/vector/vector-render-geometry";

const escapeMetadata = (value: string) => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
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
  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(document.nodes, geometryById, {
    rootId: ROOT_PARENT_ID,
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

  const geometryById = await buildGeometryById(document, loadFont);
  const svg = buildSvgExport(document.nodes, geometryById, {
    background: artboard.background,
    height: artboard.height,
    offsetX: artboard.transform.x,
    offsetY: artboard.transform.y,
    rootId: artboard.id,
    width: artboard.width,
  });

  return withDocumentMetadata(svg, document);
};
