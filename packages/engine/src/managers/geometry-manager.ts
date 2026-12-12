import { getLocalFontId, type NodeDocument } from "@punchpress/punch-schema";
import {
  buildNodeCapabilityGeometry,
  getNodeGeometrySignature,
} from "../nodes/node-capabilities";
import type { NodeRenderGeometry } from "../nodes/node-capabilities-types";
import type { FontManager } from "./font-manager";

interface GeometryCacheEntry {
  fontId: string | null;
  fontRevision: number;
  geometry: NodeRenderGeometry | null;
  node: NodeDocument | null;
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

      // Same node object at the same font revision has the same signature.
      if (cached?.node === node && cached.fontRevision === fontRevision) {
        nextCache.set(node.id, cached);
        geometryById.set(node.id, cached.geometry);
        continue;
      }

      const signature = getNodeGeometrySignature(node, fontRevision);
      const fontId = "font" in node ? getLocalFontId(node.font) : null;

      if (!signature) {
        nextCache.set(node.id, {
          fontId,
          fontRevision,
          geometry: null,
          node,
          signature,
        });
        geometryById.set(node.id, null);
        continue;
      }

      if (cached?.signature === signature) {
        nextCache.set(node.id, { ...cached, fontRevision, node });
        geometryById.set(node.id, cached.geometry);
        continue;
      }

      const font =
        "font" in node ? this.fontManager.getLoadedFont(node.font) : null;
      const builtGeometry = buildNodeCapabilityGeometry(node, font);

      if (!builtGeometry) {
        nextCache.set(node.id, {
          fontId,
          fontRevision,
          geometry: null,
          node,
          signature,
        });
        geometryById.set(node.id, null);
        continue;
      }

      if (
        !builtGeometry.ready &&
        cached?.geometry?.ready &&
        cached.fontId === fontId
      ) {
        // Keep the ready geometry under its old signature (and no node) so
        // the next read retries the build until the replacement font loads.
        nextCache.set(node.id, { ...cached, node: null });
        geometryById.set(node.id, cached.geometry);
        continue;
      }

      nextCache.set(node.id, {
        fontId,
        fontRevision,
        geometry: builtGeometry,
        node,
        signature,
      });
      geometryById.set(node.id, builtGeometry);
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
