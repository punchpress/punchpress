import { getLocalFontId, type NodeDocument } from "@punchpress/punch-schema";
import type { FontManager } from "../fonts/font-manager";
import {
  applyNodePaintToGeometry,
  buildBaseNodeCapabilityGeometry,
  getNodeGeometrySignature,
  getNodePaintSignature,
} from "../node-capabilities";
import type { NodeRenderGeometry } from "../node-capabilities-types";

interface GeometryCacheEntry {
  baseGeometry: NodeRenderGeometry | null;
  fontId: string | null;
  fontRevision: number;
  geometry: NodeRenderGeometry | null;
  node: NodeDocument | null;
  paintSignature: string;
  signature: string;
}

export interface GeometryManager {
  cache: Map<string, GeometryCacheEntry>;
  fontManager: FontManager;
  lastGeometryById: Map<string, NodeRenderGeometry | null>;
  lastNodes: readonly NodeDocument[] | null;
  lastRevision: number;
}

export class GeometryManager {
  constructor(fontManager: FontManager) {
    this.fontManager = fontManager;
    this.cache = new Map();
    this.lastNodes = null;
    this.lastRevision = -1;
    this.lastGeometryById = new Map();
  }

  getAll(
    nodes: readonly NodeDocument[],
    fontRevision: number
  ): Map<string, NodeRenderGeometry | null> {
    if (this.lastNodes === nodes && this.lastRevision === fontRevision) {
      return this.lastGeometryById;
    }

    const nextCache = new Map<string, GeometryCacheEntry>();
    const geometryById = new Map<string, NodeRenderGeometry | null>();

    for (const node of nodes) {
      const cached = this.cache.get(node.id);

      if (cached?.node === node && cached.fontRevision === fontRevision) {
        nextCache.set(node.id, cached);
        geometryById.set(node.id, cached.geometry);
        continue;
      }

      const signature = getNodeGeometrySignature(node, fontRevision);
      const paintSignature = getNodePaintSignature(node);
      const fontId = "font" in node ? getLocalFontId(node.font) : null;

      if (!signature) {
        nextCache.set(node.id, {
          baseGeometry: null,
          fontId,
          fontRevision,
          geometry: null,
          node,
          paintSignature,
          signature,
        });
        geometryById.set(node.id, null);
        continue;
      }

      if (cached?.signature === signature) {
        if (cached.paintSignature === paintSignature) {
          nextCache.set(node.id, { ...cached, fontRevision, node });
          geometryById.set(node.id, cached.geometry);
          continue;
        }

        const decoratedGeometry = applyNodePaintToGeometry(
          node,
          cached.baseGeometry
        );

        nextCache.set(node.id, {
          ...cached,
          fontRevision,
          geometry: decoratedGeometry,
          node,
          paintSignature,
        });
        geometryById.set(node.id, decoratedGeometry);
        continue;
      }

      const font =
        "font" in node ? this.fontManager.getLoadedFont(node.font) : null;
      const baseGeometry = buildBaseNodeCapabilityGeometry(node, font);

      if (!baseGeometry) {
        nextCache.set(node.id, {
          baseGeometry: null,
          fontId,
          fontRevision,
          geometry: null,
          node,
          paintSignature,
          signature,
        });
        geometryById.set(node.id, null);
        continue;
      }

      if (
        !baseGeometry.ready &&
        cached?.geometry?.ready &&
        cached.fontId === fontId
      ) {
        nextCache.set(node.id, { ...cached, node: null });
        geometryById.set(node.id, cached.geometry);
        continue;
      }

      const decoratedGeometry = applyNodePaintToGeometry(node, baseGeometry);

      nextCache.set(node.id, {
        baseGeometry,
        fontId,
        fontRevision,
        geometry: decoratedGeometry,
        node,
        paintSignature,
        signature,
      });
      geometryById.set(node.id, decoratedGeometry);
    }

    this.cache = nextCache;
    this.lastNodes = nodes;
    this.lastRevision = fontRevision;
    this.lastGeometryById = geometryById;

    return geometryById;
  }

  getById(
    nodes: readonly NodeDocument[],
    fontRevision: number,
    nodeId: string
  ): NodeRenderGeometry | null {
    return this.getAll(nodes, fontRevision).get(nodeId) || null;
  }
}
