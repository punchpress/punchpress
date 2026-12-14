import type { GroupNodeDocument } from "@punchpress/punch-schema";
import type { NodeCapabilities } from "../node-capabilities-types";
import { createDefaultGroupNode } from "./model";

export const groupNodeCapabilities: NodeCapabilities<GroupNodeDocument> & {
  createDefaultNode: typeof createDefaultGroupNode;
} = {
  buildGeometry: () => null,

  createDefaultNode: (name?: string) => {
    return createDefaultGroupNode(name);
  },

  getFrameFromGeometry: () => null,

  getFrame: (editor, nodeId) => {
    const descendantLeafNodeIds = editor.nodes.getDescendantLeafIds(nodeId);
    if (descendantLeafNodeIds.length === 0) {
      return null;
    }

    const bounds = editor.selection.getBounds(descendantLeafNodeIds);
    if (!bounds) {
      return null;
    }

    return {
      bounds,
      transform: undefined,
    };
  },

  getGeometrySignature: (node, fontRevision) => {
    return `${fontRevision}:${node.id}:${node.type}`;
  },

  getLocalBounds: () => null,

  getSurfaceGeometry: () => null,

  getHitBounds: () => null,

  getEditCapabilities: () => ({
    canEditPath: false,
    canEditText: false,
    guide: null,
    hasExpandedHitBounds: false,
    pathEditingOverlayMode: "keep-transform",
    requiresPathEditing: false,
  }),

  getSourceKind: () => "container",

  getResizeMode: () => "children",

  getRotateMode: () => "children",

  canPersistPathEditing: () => false,

  getEditablePathSession: () => null,

  type: "group",
};
