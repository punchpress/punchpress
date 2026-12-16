import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { artboardNodeCapabilities } from "./artboard/artboard-capabilities";
import { emptyNodeCapabilities } from "./empty/empty-capabilities";
import type { OpenTypeFont } from "./fonts/opentype-types";
import { groupNodeCapabilities } from "./group/group-capabilities";
import { imageNodeCapabilities } from "./image/image-capabilities";
import type {
  NodeByTypeMap,
  NodeCapabilities,
  NodeFrameOptions,
  NodeRenderGeometry,
  NodeSurface,
} from "./node-capabilities-types";
import { pathNodeCapabilities } from "./path/path-capabilities";
import { shapeNodeCapabilities } from "./shape/shape-capabilities";
import { textNodeCapabilities } from "./text/text-capabilities";
import { vectorNodeCapabilities } from "./vector/vector-capabilities";

const nodeCapabilitiesByType: {
  [K in keyof NodeByTypeMap]: NodeCapabilities<NodeByTypeMap[K]>;
} = {
  artboard: artboardNodeCapabilities,
  empty: emptyNodeCapabilities,
  group: groupNodeCapabilities,
  image: imageNodeCapabilities,
  path: pathNodeCapabilities,
  shape: shapeNodeCapabilities,
  text: textNodeCapabilities,
  vector: vectorNodeCapabilities,
};

export function getNodeCapabilities<TNode extends NodeDocument>(
  node: TNode
): NodeCapabilities<TNode>;
export function getNodeCapabilities(
  node: NodeDocument | null | undefined
): NodeCapabilities<NodeDocument> | null;
export function getNodeCapabilities(
  node: NodeDocument | null | undefined
): NodeCapabilities<NodeDocument> | null {
  if (!node) {
    return null;
  }

  return (
    (nodeCapabilitiesByType[
      node.type
    ] as unknown as NodeCapabilities<NodeDocument>) || null
  );
}

export const canNodePersistPathEditing = (
  node: NodeDocument | null | undefined
) => {
  return Boolean(getNodeCapabilities(node)?.canPersistPathEditing?.(node!));
};

export const getNodeFrameFromGeometry = (
  node: NodeDocument | null | undefined,
  geometry: NodeRenderGeometry | null | undefined,
  surface: NodeSurface,
  options: NodeFrameOptions = {}
) => {
  if (!node) {
    return null;
  }

  return (
    getNodeCapabilities(node)?.getFrameFromGeometry(
      node,
      geometry,
      surface,
      options
    ) || null
  );
};

export const buildBaseNodeCapabilityGeometry = (
  node: NodeDocument | null | undefined,
  font?: OpenTypeFont | null
) => {
  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.buildGeometry(node, font) || null;
};

export const applyNodePaintToGeometry = (
  node: NodeDocument | null | undefined,
  baseGeometry: NodeRenderGeometry | null
) => {
  if (!(node && baseGeometry)) {
    return baseGeometry;
  }

  const capabilities = getNodeCapabilities(node);

  return capabilities?.applyPaintToGeometry
    ? capabilities.applyPaintToGeometry(node, baseGeometry)
    : baseGeometry;
};

export const buildNodeCapabilityGeometry = (
  node: NodeDocument | null | undefined,
  font?: OpenTypeFont | null
) => {
  return applyNodePaintToGeometry(
    node,
    buildBaseNodeCapabilityGeometry(node, font)
  );
};

export const getNodeGeometrySignature = (
  node: NodeDocument | null | undefined,
  fontRevision: number
) => {
  if (!node) {
    return "";
  }

  return getNodeCapabilities(node)?.getGeometrySignature(node, fontRevision);
};

export const getNodePaintSignature = (
  node: NodeDocument | null | undefined
) => {
  if (!node) {
    return "";
  }

  return getNodeCapabilities(node)?.getPaintSignature?.(node) || "";
};

export const getNodeSurfaceFrame = (
  editor: Editor,
  nodeId: string,
  surface: NodeSurface,
  options: NodeFrameOptions = {}
) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.getFrame(
    editor,
    nodeId,
    node,
    surface,
    options
  );
};

export const getNodeSurfaceGeometry = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.getSurfaceGeometry(editor, nodeId) || null;
};

export const getNodeSurfaceLocalBounds = (
  editor: Editor,
  nodeId: string,
  surface: NodeSurface,
  options: NodeFrameOptions = {}
) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.getLocalBounds(
    editor,
    nodeId,
    node,
    surface,
    options
  );
};

export const getNodeHitBounds = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.getHitBounds(editor, nodeId, node) || null;
};

export const getNodeEditCapabilities = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node || editor.nodes.isLocked(nodeId)) {
    return null;
  }

  return (
    getNodeCapabilities(node)?.getEditCapabilities(editor, nodeId, node) || null
  );
};

export const getNodeSourceKind = (node: NodeDocument | null | undefined) => {
  if (!node) {
    return null;
  }

  return getNodeCapabilities(node)?.getSourceKind?.(node) || null;
};

export const getNodeResizeMode = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return "none";
  }

  return (
    getNodeCapabilities(node)?.getResizeMode?.(editor, nodeId, node) || "none"
  );
};

export const getNodeRotateMode = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return "none";
  }

  return (
    getNodeCapabilities(node)?.getRotateMode?.(editor, nodeId, node) || "none"
  );
};

export const getNodeEditablePathSession = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return (
    getNodeCapabilities(node)?.getEditablePathSession?.(editor, nodeId, node) ||
    null
  );
};
