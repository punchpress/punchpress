import type {
  NodeDocument,
  VectorContourDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  LegacyVectorNodeWithContours,
  NodeCapabilities,
  NodeFrame,
  NodeRenderGeometry,
} from "../node-capabilities-types";
import { toTransformedWorldFrame, toWorldFrame } from "../node-frame-utils";
import { createDefaultVectorNode } from "./model";
import { buildVectorNodeGeometry } from "./vector-engine";

const supportsEditableContours = (
  node: NodeDocument | LegacyVectorNodeWithContours | null | undefined
): node is VectorNodeDocument & {
  contours: readonly VectorContourDocument[];
} => {
  return Boolean(
    node &&
    "contours" in node &&
    Array.isArray(node.contours) &&
    node.contours.length > 0
  );
};

const getVectorSurfaceGeometry = (
  editor: Editor,
  nodeId: string,
  node: NodeDocument
): NodeRenderGeometry | null => {
  if (supportsEditableContours(node)) {
    return editor.nodes.getGeometry(nodeId);
  }

  return editor.vectorRenderSurfaces.getById(editor, nodeId);
};

const getContainerFrame = (
  geometry: NodeRenderGeometry | null | undefined
): NodeFrame | null => {
  if (!geometry?.bbox) {
    return null;
  }

  return {
    bounds: geometry.bbox,
    transform: undefined,
  };
};

export const vectorNodeCapabilities: NodeCapabilities<VectorNodeDocument> & {
  createDefaultNode: typeof createDefaultVectorNode;
} = {
  buildGeometry: (node) => {
    return buildVectorNodeGeometry(node as LegacyVectorNodeWithContours);
  },

  createDefaultNode: () => {
    return createDefaultVectorNode();
  },

  getFrameFromGeometry: (node, geometry, surface) => {
    switch (surface) {
      case "render":
        return toWorldFrame(node, geometry?.bbox);
      case "selection":
      case "transform":
        return toTransformedWorldFrame(node, geometry?.bbox);
      default:
        return null;
    }
  },

  getFrame: (editor, nodeId, node, surface) => {
    const geometry = getVectorSurfaceGeometry(editor, nodeId, node);

    if (!supportsEditableContours(node)) {
      return getContainerFrame(geometry);
    }

    return vectorNodeCapabilities.getFrameFromGeometry(node, geometry, surface);
  },

  getGeometrySignature: (node, fontRevision) => {
    return JSON.stringify({
      contours: (node as LegacyVectorNodeWithContours).contours,
      fontRevision,
      id: node.id,
      type: node.type,
    });
  },

  getLocalBounds: (editor, nodeId) => {
    const node = editor.nodes.get(nodeId);

    return node
      ? getVectorSurfaceGeometry(editor, nodeId, node)?.bbox || null
      : null;
  },

  getSurfaceGeometry: (editor, nodeId) => {
    const node = editor.nodes.get(nodeId);

    return node?.type === "vector"
      ? getVectorSurfaceGeometry(editor, nodeId, node)
      : null;
  },

  getHitBounds: (editor, nodeId) => {
    const node = editor.nodes.get(nodeId);

    return node
      ? getVectorSurfaceGeometry(editor, nodeId, node)?.bbox || null
      : null;
  },

  getEditCapabilities: (_editor, _nodeId, node) => {
    if (!supportsEditableContours(node)) {
      return {
        canEditPath: false,
        canEditText: false,
        guide: null,
        hasExpandedHitBounds: false,
        pathEditingOverlayMode: "keep-transform",
        requiresPathEditing: false,
      };
    }

    return {
      canEditPath: true,
      canEditText: false,
      guide: null,
      hasExpandedHitBounds: false,
      pathEditingOverlayMode: "replace-transform",
      requiresPathEditing: true,
    };
  },

  getResizeMode: (_editor, _nodeId, node) =>
    supportsEditableContours(node) ? "scale" : "children",

  getSourceKind: () => "vector",

  getRotateMode: (_editor, _nodeId, node) =>
    supportsEditableContours(node) ? "self" : "children",

  canPersistPathEditing: (node) => supportsEditableContours(node),

  getEditablePathSession: (editor, nodeId, node) => {
    if (!supportsEditableContours(node)) {
      return null;
    }

    return {
      backend: "vector-path",
      contours: [
        ...(editor.tools.pathEditing.getPreviewContours(nodeId) ||
          node.contours ||
          []),
      ],
      interactionPolicy: {
        canInsertPoint: true,
      },
      nodeId,
      nodeType: node.type,
      selectedPoints:
        editor.tools.pathEditing.nodeId === nodeId
          ? editor.tools.pathEditing.points
          : [],
      selectedPoint:
        editor.tools.pathEditing.nodeId === nodeId
          ? editor.tools.pathEditing.point
          : null,
    };
  },

  type: "vector",
};
