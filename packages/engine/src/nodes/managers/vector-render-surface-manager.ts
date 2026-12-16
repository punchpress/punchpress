import type {
  NodeDocument,
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  getNodeGeometrySignature,
  getNodePaintSignature,
} from "../node-capabilities";
import type { NodeRenderGeometry } from "../node-capabilities-types";
import type { Point } from "../primitives/geometry-types";
import { getVectorChildPathNodes } from "../vector/vector-path-composition";
import { buildVectorRenderGeometry } from "../vector/vector-render-geometry";

interface VectorRenderPreview {
  delta: Point;
  nodeIds: string[];
}

interface VectorRenderSurfaceCacheEntry {
  childPathNodes: readonly PathNodeDocument[];
  fontRevision: number;
  geometry: NodeRenderGeometry | null;
  signature: string;
  vectorNode: VectorNodeDocument;
}

const haveSamePathNodes = (
  left: readonly PathNodeDocument[],
  right: readonly PathNodeDocument[]
) => {
  if (left.length !== right.length) {
    return false;
  }

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      return false;
    }
  }

  return true;
};

const getPreviewAdjustedPathNode = (
  pathNode: PathNodeDocument,
  preview: VectorRenderPreview | null
): PathNodeDocument => {
  if (!preview?.nodeIds.includes(pathNode.id)) {
    return pathNode;
  }

  return {
    ...pathNode,
    transform: {
      ...pathNode.transform,
      x: (pathNode.transform.x || 0) + preview.delta.x,
      y: (pathNode.transform.y || 0) + preview.delta.y,
    },
  };
};

const getVectorRenderPreview = (
  editor: Editor,
  childPathNodes: readonly PathNodeDocument[]
): VectorRenderPreview | null => {
  const preview = editor.selection.preview.drag;
  const previewNodeIds = preview?.nodeIds;

  if (!(preview?.delta && previewNodeIds && previewNodeIds.length > 0)) {
    return null;
  }

  const visibleChildPathIds = childPathNodes
    .filter((pathNode) => pathNode.visible !== false)
    .map((pathNode) => pathNode.id);
  const previewedChildPathIds = visibleChildPathIds.filter((pathNodeId) => {
    return previewNodeIds.includes(pathNodeId);
  });

  if (previewedChildPathIds.length === 0) {
    return null;
  }

  const coversWholeVector =
    visibleChildPathIds.length > 0 &&
    visibleChildPathIds.every((pathNodeId) => {
      return previewNodeIds.includes(pathNodeId);
    });

  if (coversWholeVector) {
    return null;
  }

  return {
    delta: {
      x: preview.delta.x,
      y: preview.delta.y,
    },
    nodeIds: previewedChildPathIds,
  };
};

const getVectorRenderSurfaceSignature = (
  editor: Editor,
  vectorNode: VectorNodeDocument,
  childPathNodes: readonly PathNodeDocument[],
  preview: VectorRenderPreview | null
) => {
  return JSON.stringify({
    childPaths: childPathNodes.map((pathNode) => ({
      geometry: getNodeGeometrySignature(pathNode, editor.nodes.fonts.revision),
      id: pathNode.id,
      paint: getNodePaintSignature(pathNode),
      transform: pathNode.transform,
      visible: pathNode.visible !== false,
    })),
    preview: preview
      ? {
          delta: preview.delta,
          nodeIds: preview.nodeIds,
        }
      : null,
    vector: {
      compoundWrapper: Boolean(vectorNode.compoundWrapper),
      id: vectorNode.id,
      pathComposition: vectorNode.pathComposition || "independent",
    },
  });
};

const pruneCache = (
  cache: Map<string, VectorRenderSurfaceCacheEntry>,
  liveVectorNodeIds: Set<string>
) => {
  for (const nodeId of cache.keys()) {
    if (!liveVectorNodeIds.has(nodeId)) {
      cache.delete(nodeId);
    }
  }
};

export interface VectorRenderSurfaceManager {
  buildSurface: typeof buildVectorRenderGeometry;
  durableCache: Map<string, VectorRenderSurfaceCacheEntry>;
  lastNodes: readonly NodeDocument[] | null;
  previewCache: Map<string, VectorRenderSurfaceCacheEntry>;
}

export class VectorRenderSurfaceManager {
  constructor(buildSurface = buildVectorRenderGeometry) {
    this.buildSurface = buildSurface;
    this.durableCache = new Map();
    this.lastNodes = null;
    this.previewCache = new Map();
  }

  syncNodes(nodes: readonly NodeDocument[]) {
    if (this.lastNodes === nodes) {
      return;
    }

    this.lastNodes = nodes;

    if (this.durableCache.size === 0 && this.previewCache.size === 0) {
      return;
    }

    const liveVectorNodeIds = new Set<string>();

    for (const node of nodes) {
      if (node.type === "vector") {
        liveVectorNodeIds.add(node.id);
      }
    }

    pruneCache(this.durableCache, liveVectorNodeIds);
    pruneCache(this.previewCache, liveVectorNodeIds);
  }

  getById(editor: Editor, nodeId: string): NodeRenderGeometry | null {
    return this.resolveById(editor, nodeId, true);
  }

  getDurableById(editor: Editor, nodeId: string): NodeRenderGeometry | null {
    return this.resolveById(editor, nodeId, false);
  }

  private resolveById(
    editor: Editor,
    nodeId: string,
    includePreview: boolean
  ): NodeRenderGeometry | null {
    this.syncNodes(editor.nodes.all);

    const vectorNode = editor.nodes.get(nodeId);

    if (vectorNode?.type !== "vector") {
      this.durableCache.delete(nodeId);
      this.previewCache.delete(nodeId);
      return null;
    }

    const childPathNodes = getVectorChildPathNodes(editor, nodeId);

    if (childPathNodes.length === 0) {
      this.durableCache.delete(nodeId);
      this.previewCache.delete(nodeId);
      return null;
    }

    const preview = includePreview
      ? getVectorRenderPreview(editor, childPathNodes)
      : null;
    const cache = preview ? this.previewCache : this.durableCache;
    const cached = cache.get(nodeId);
    const fontRevision = editor.nodes.fonts.revision;

    if (
      !preview &&
      cached &&
      cached.vectorNode === vectorNode &&
      cached.fontRevision === fontRevision &&
      haveSamePathNodes(cached.childPathNodes, childPathNodes)
    ) {
      if (includePreview) {
        this.previewCache.delete(nodeId);
      }

      return cached.geometry;
    }

    const previewAdjustedChildPathNodes = preview
      ? childPathNodes.map((pathNode) => {
          return getPreviewAdjustedPathNode(pathNode, preview);
        })
      : childPathNodes;
    const signature = getVectorRenderSurfaceSignature(
      editor,
      vectorNode,
      previewAdjustedChildPathNodes,
      preview
    );

    if (cached?.signature === signature) {
      cache.set(nodeId, {
        childPathNodes,
        fontRevision,
        geometry: cached.geometry,
        signature,
        vectorNode,
      });

      if (!preview && includePreview) {
        this.previewCache.delete(nodeId);
      }

      return cached.geometry;
    }

    const geometry = this.buildSurface(
      vectorNode,
      previewAdjustedChildPathNodes,
      (pathNode) => editor.nodes.getGeometry(pathNode.id)
    );

    cache.set(nodeId, {
      childPathNodes,
      fontRevision,
      geometry,
      signature,
      vectorNode,
    });

    if (!preview && includePreview) {
      this.previewCache.delete(nodeId);
    }

    return geometry;
  }
}
