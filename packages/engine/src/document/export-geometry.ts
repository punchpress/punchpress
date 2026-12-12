import {
  type ArtboardNodeDocument,
  getFontFaceKey,
  getFontFaceKeyId,
  type NodeDocument,
  type PathNodeDocument,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import type { OpenTypeFont } from "../nodes/fonts/opentype-types";
import { buildNodeCapabilityGeometry } from "../nodes/node-capabilities";
import type { NodeRenderGeometry } from "../nodes/node-capabilities-types";
import { buildVectorRenderGeometry } from "../nodes/vector/vector-render-geometry";

export type LoadExportFont = (
  font: TextNodeDocument["font"]
) => Promise<unknown>;

export const buildGeometryByIdInternal = async (
  nodes: readonly NodeDocument[],
  loadFont: LoadExportFont,
  ignoreFontErrors: boolean
) => {
  const fontPromises = new Map<string, Promise<unknown>>();
  const geometryById = new Map<string, NodeRenderGeometry | null>();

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

    const font = (
      fontKey ? await fontPromises.get(fontKey) : null
    ) as OpenTypeFont | null;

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

    const childPathNodes = nodes.filter(
      (childNode): childNode is PathNodeDocument =>
        childNode.parentId === node.id && childNode.type === "path"
    );

    geometryById.set(
      node.id,
      buildVectorRenderGeometry(
        node,
        childPathNodes,
        (pathNode) => geometryById.get(pathNode.id) || null
      )
    );
  }

  return geometryById;
};

export const getMultiArtboardBounds = (
  artboards: readonly ArtboardNodeDocument[]
) => {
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
