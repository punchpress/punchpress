import {
  type ArtboardNodeDocument,
  getFontFaceKey,
  getFontFaceKeyId,
  type NodeDocument,
  type PunchRecord,
  ROOT_PARENT_ID,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import { buildNodeCapabilityGeometry } from "../nodes/node-capabilities";
import { buildVectorRenderGeometry } from "../nodes/vector/vector-render-geometry";
import {
  createOutputInkReader,
  getDocumentInkSource,
} from "../render-tree/output-ink";
import type { BakedNodeVisual } from "./svg-export/export-context";
import { buildSvgExport } from "./svg-export/svg-export";

// Paint-ordered nodes to draw plus serialized snapshot text and optional
// comments lane records for SVG-first editable saves.
export interface ExportDocument {
  commentRecords?: readonly PunchRecord[];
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
  fallbackVisuals?: ReadonlyMap<string, BakedNodeVisual>;
  fontFilesByFontId?: ReadonlyMap<string, string>;
  // Off for pixel rasterization output (clean visual-only SVG).
  metadata?: boolean;
  // Crop box relative to the artboard's top-left.
  region?: ExportRegion;
  resolveAssetHref?: (src: string, mimeType?: string) => string;
}

const buildGeometryByIdInternal = async (
  nodes: readonly NodeDocument[],
  loadFont: LoadExportFont,
  ignoreFontErrors: boolean
) => {
  const fontPromises = new Map<string, Promise<unknown>>();
  const geometryById = new Map();

  for (const node of nodes) {
    const fontKey =
      node.type === "text" ? getFontFaceKeyId(getFontFaceKey(node.font)) : null;

    if (node.type === "text" && fontKey && !fontPromises.has(fontKey)) {
      const promise = Promise.resolve(loadFont(node.font));
      fontPromises.set(
        fontKey,
        ignoreFontErrors ? promise.catch(() => null) : promise
      );
    }

    const font = fontKey ? await fontPromises.get(fontKey) : null;

    if (node.type === "vector") {
      continue;
    }

    if (node.type === "text" && !font && ignoreFontErrors) {
      geometryById.set(node.id, null);
      continue;
    }

    geometryById.set(node.id, buildNodeCapabilityGeometry(node, font));
  }

  for (const node of nodes) {
    if (node.type !== "vector") {
      continue;
    }

    const childPathNodes = nodes.filter((childNode) => {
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

const buildGeometryById = (
  document: ExportDocument,
  loadFont: LoadExportFont
) => buildGeometryByIdInternal(document.nodes, loadFont, false);

// Safe variant used for Save (Cmd+S) and folder workspaces: missing fonts
// resolve to null geometry instead of throwing so Save is never blocked.
export const buildGeometryByIdSafe = (
  nodes: readonly NodeDocument[],
  loadFont: LoadExportFont
) => buildGeometryByIdInternal(nodes, loadFont, true);

const getMultiArtboardBounds = (artboards: readonly ArtboardNodeDocument[]) => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const artboard of artboards) {
    minX = Math.min(minX, artboard.transform.x);
    minY = Math.min(minY, artboard.transform.y);
    maxX = Math.max(maxX, artboard.transform.x + artboard.width);
    maxY = Math.max(maxY, artboard.transform.y + artboard.height);
  }

  return {
    height: Math.max(1, maxY - minY),
    offsetX: minX,
    offsetY: minY,
    width: Math.max(1, maxX - minX),
  };
};

const buildWholeDocumentSvg = (
  document: ExportDocument,
  geometryById: Map<string, any>,
  options: SvgExportOptions = {}
) => {
  const editable = options.metadata !== false;
  const commentsJson =
    editable && document.commentRecords && document.commentRecords.length > 0
      ? JSON.stringify(document.commentRecords)
      : null;

  const artboards = document.nodes.filter(
    (node): node is ArtboardNodeDocument =>
      node.type === "artboard" && node.parentId === ROOT_PARENT_ID
  );
  const looseRootNodes = document.nodes.filter(
    (node) => node.parentId === ROOT_PARENT_ID && node.type !== "artboard"
  );

  // Single-frame standalone SVG: root <svg> carries frame viewBox & metadata.
  if (editable && artboards.length === 1 && looseRootNodes.length === 0) {
    const frameNode = artboards[0];
    return buildSvgExport(document.nodes, geometryById, {
      background: frameNode.background,
      commentsJson,
      editable: true,
      fallbackVisuals: options.fallbackVisuals,
      fontFilesByFontId: options.fontFilesByFontId,
      frameNode,
      height: frameNode.height,
      offsetX: frameNode.transform.x,
      offsetY: frameNode.transform.y,
      resolveAssetHref: options.resolveAssetHref,
      rootId: frameNode.id,
      width: frameNode.width,
    });
  }

  if (artboards.length > 0) {
    const bounds = getMultiArtboardBounds(artboards);
    return buildSvgExport(document.nodes, geometryById, {
      background: null,
      commentsJson,
      editable,
      fallbackVisuals: options.fallbackVisuals,
      fontFilesByFontId: options.fontFilesByFontId,
      height: bounds.height,
      offsetX: bounds.offsetX,
      offsetY: bounds.offsetY,
      resolveAssetHref: options.resolveAssetHref,
      rootId: ROOT_PARENT_ID,
      width: bounds.width,
    });
  }

  return buildSvgExport(document.nodes, geometryById, {
    commentsJson,
    editable,
    fallbackVisuals: options.fallbackVisuals,
    fontFilesByFontId: options.fontFilesByFontId,
    resolveAssetHref: options.resolveAssetHref,
    rootId: ROOT_PARENT_ID,
  });
};

export const exportDesignDocument = async (
  document: ExportDocument,
  loadFont: LoadExportFont,
  options: SvgExportOptions = {}
) => {
  const geometryById = await buildGeometryById(document, loadFont);
  return buildWholeDocumentSvg(document, geometryById, options);
};

// Saves an editable standalone SVG document without ever failing on missing
// fonts: unresolved text nodes preserve previously baked visual paths.
export const saveDesignDocumentSvg = async (
  document: ExportDocument,
  loadFont: LoadExportFont,
  options: SvgExportOptions = {}
) => {
  const geometryById = await buildGeometryByIdSafe(document.nodes, loadFont);
  return buildWholeDocumentSvg(document, geometryById, {
    ...options,
    metadata: true,
  });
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

  const region = options.region ?? {
    height: artboard.height,
    width: artboard.width,
    x: 0,
    y: 0,
  };
  const geometryById = await buildGeometryById(document, loadFont);
  const editable = options.metadata !== false && !options.region;

  return buildSvgExport(document.nodes, geometryById, {
    background: artboard.background,
    editable,
    fallbackVisuals: options.fallbackVisuals,
    fontFilesByFontId: options.fontFilesByFontId,
    frameNode: editable ? artboard : null,
    height: region.height,
    offsetX: artboard.transform.x + region.x,
    offsetY: artboard.transform.y + region.y,
    resolveAssetHref: options.resolveAssetHref,
    rootId: artboard.id,
    width: region.width,
  });
};

// Every visible node over a document-space box, on a transparent background.
export const exportRegionSvg = async (
  document: ExportDocument,
  region: ExportRegion,
  loadFont: LoadExportFont,
  options: Pick<SvgExportOptions, "metadata"> = {}
) => {
  const geometryById = await buildGeometryById(document, loadFont);

  return buildSvgExport(document.nodes, geometryById, {
    background: null,
    editable: options.metadata !== false,
    height: region.height,
    offsetX: region.x,
    offsetY: region.y,
    rootId: ROOT_PARENT_ID,
    width: region.width,
  });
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

  const nodeById = new Map(document.nodes.map((entry) => [entry.id, entry]));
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
