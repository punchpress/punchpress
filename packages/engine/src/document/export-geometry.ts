import {
  type ArtboardNodeDocument,
  getFontFaceKey,
  getFontFaceKeyId,
  type NodeDocument,
  type PathNodeDocument,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  buildNodeCapabilityGeometry,
  buildVectorRenderGeometry,
  type NodeRenderGeometry,
  type OpenTypeFont,
} from "../nodes";

export type LoadExportFont = (
  font: TextNodeDocument["font"]
) => Promise<unknown>;

export type CachedGeometryReader = (
  node: NodeDocument
) => NodeRenderGeometry | null | undefined;

export interface BuildGeometryOptions {
  getCachedGeometry?: CachedGeometryReader;
  skipHidden?: boolean;
}

export const createEditorGeometryCacheReader = (
  editor: Editor
): CachedGeometryReader | undefined => {
  if (editor.rasterStrokeRuntime.hasActiveSession()) {
    return undefined;
  }

  const cachedById = editor.nodes.geometryById;

  return (node) => {
    const liveNode = editor.nodes.get(node.id);
    if (!liveNode || liveNode.type !== node.type) {
      return undefined;
    }

    if (node.type === "vector") {
      return editor.vectorRenderSurfaces.getDurableById(editor, node.id);
    }

    const cached = cachedById.get(node.id);
    if (cached === undefined) {
      return undefined;
    }

    if (node.type === "text" && !cached?.ready) {
      return undefined;
    }

    return cached;
  };
};

const getHiddenIds = (nodes: readonly NodeDocument[]) => {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const hidden = new Map<string, boolean>();

  const isHidden = (nodeId: string): boolean => {
    const cached = hidden.get(nodeId);
    if (cached !== undefined) {
      return cached;
    }

    const node = byId.get(nodeId);
    if (!node) {
      return false;
    }

    const result =
      node.visible === false ||
      (node.parentId !== undefined && isHidden(node.parentId));
    hidden.set(nodeId, result);
    return result;
  };

  for (const node of nodes) {
    isHidden(node.id);
  }

  return hidden;
};

export const buildGeometryByIdInternal = async (
  nodes: readonly NodeDocument[],
  loadFont: LoadExportFont,
  ignoreFontErrors: boolean,
  options: BuildGeometryOptions = {}
) => {
  const { getCachedGeometry, skipHidden = false } = options;
  const hiddenById = skipHidden ? getHiddenIds(nodes) : null;
  const fontPromises = new Map<string, Promise<unknown>>();
  const geometryById = new Map<string, NodeRenderGeometry | null>();
  const childPathsByVectorId = new Map<string, PathNodeDocument[]>();
  const pendingTextNodes: Array<{ fontKey: string; node: TextNodeDocument }> =
    [];
  const vectorNodes: NodeDocument[] = [];

  for (const node of nodes) {
    if (node.type === "path") {
      const siblings = childPathsByVectorId.get(node.parentId);
      if (siblings) {
        siblings.push(node);
      } else {
        childPathsByVectorId.set(node.parentId, [node]);
      }
    }

    if (hiddenById?.get(node.id)) {
      continue;
    }

    if (node.type === "vector") {
      vectorNodes.push(node);
      continue;
    }

    const cached = getCachedGeometry?.(node);
    if (cached !== undefined) {
      geometryById.set(node.id, cached);
      continue;
    }

    if (node.type === "text") {
      const fontKey = getFontFaceKeyId(getFontFaceKey(node.font));
      if (!fontPromises.has(fontKey)) {
        const promise = Promise.resolve(loadFont(node.font));
        fontPromises.set(
          fontKey,
          ignoreFontErrors ? promise.catch(() => null) : promise
        );
      }
      pendingTextNodes.push({ fontKey, node });
      continue;
    }

    geometryById.set(node.id, buildNodeCapabilityGeometry(node, null));
  }

  if (pendingTextNodes.length > 0) {
    const resolvedFonts = new Map<string, OpenTypeFont | null>();
    await Promise.all(
      [...fontPromises.entries()].map(async ([fontKey, promise]) => {
        resolvedFonts.set(fontKey, (await promise) as OpenTypeFont | null);
      })
    );

    for (const { fontKey, node } of pendingTextNodes) {
      const font = resolvedFonts.get(fontKey) ?? null;

      if (!font && ignoreFontErrors) {
        geometryById.set(node.id, null);
        continue;
      }

      geometryById.set(node.id, buildNodeCapabilityGeometry(node, font));
    }
  }

  for (const node of vectorNodes) {
    if (node.type !== "vector") {
      continue;
    }

    const cached = getCachedGeometry?.(node);
    if (cached !== undefined) {
      geometryById.set(node.id, cached);
      continue;
    }

    const childPathNodes = childPathsByVectorId.get(node.id) ?? [];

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
