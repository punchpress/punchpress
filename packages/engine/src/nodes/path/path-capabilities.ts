import type {
  PathNodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import { getPaintSignature } from "../../appearance";
import type { NodeCapabilities } from "../node-capabilities-types";
import { toTransformedWorldFrame, toWorldFrame } from "../node-frame-utils";
import { createDefaultPathNode } from "./model";
import { getPathNodeContours } from "./path-contours";
import { buildPathNodeGeometry } from "./path-engine";

export const pathNodeCapabilities: NodeCapabilities<PathNodeDocument> & {
  createDefaultNode: typeof createDefaultPathNode;
} = {
  buildGeometry: (node) => {
    return buildPathNodeGeometry(node);
  },

  createDefaultNode: (parentId: string) => {
    return createDefaultPathNode(parentId);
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
    const geometry = editor.nodes.getGeometry(nodeId);

    return pathNodeCapabilities.getFrameFromGeometry(node, geometry, surface);
  },

  getGeometrySignature: (node, fontRevision) => {
    return [
      getContoursSignature(getPathNodeContours(node)),
      node.fillRule,
      fontRevision,
      getPaintSignature(node),
    ].join("|");
  },

  getLocalBounds: (editor, nodeId) => {
    return editor.nodes.getGeometry(nodeId)?.bbox || null;
  },

  getSurfaceGeometry: (editor, nodeId) => {
    return editor.nodes.getGeometry(nodeId);
  },

  getHitBounds: (editor, nodeId) => {
    return editor.nodes.getGeometry(nodeId)?.bbox || null;
  },

  getEditCapabilities: () => ({
    canEditPath: true,
    canEditText: false,
    guide: null,
    hasExpandedHitBounds: false,
    pathEditingOverlayMode: "replace-transform",
    requiresPathEditing: true,
  }),

  getSourceKind: () => "vector",

  getResizeMode: () => "scale",

  getRotateMode: () => "self",

  canPersistPathEditing: () => true,

  getEditablePathSession: (editor, nodeId, node) => ({
    backend: "vector-path",
    contours:
      editor.tools.pathEditing.getPreviewContours(nodeId) ||
      getPathNodeContours(node),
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
  }),

  type: "path",
};

const contoursSignatures = new WeakMap<object, string>();

const getContoursSignature = (contours: readonly VectorContourDocument[]) => {
  const cached = contoursSignatures.get(contours);

  if (cached !== undefined) {
    return cached;
  }

  const signature = JSON.stringify(contours);
  contoursSignatures.set(contours, signature);

  return signature;
};
