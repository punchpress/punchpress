import type { Editor } from "@punchpress/engine";
import { getGroupNodeArtState, getNodeOpacity } from "./node-render-tree";

type EditorNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;
type EditorState = ReturnType<Editor["getState"]>;

export const mergeNodeUpdate = <T extends EditorNode>(
  node: T,
  nodeUpdate: Record<string, unknown> | null | undefined
): T => {
  const existingTransform =
    "transform" in node && node.transform ? node.transform : {};
  const nextTransform =
    nodeUpdate &&
    typeof nodeUpdate.transform === "object" &&
    nodeUpdate.transform !== null
      ? nodeUpdate.transform
      : {};

  return {
    ...node,
    ...nodeUpdate,
    transform: {
      ...existingTransform,
      ...nextTransform,
    },
  };
};

export const getResizePreviewNode = (
  editor: Editor,
  nodeId: string
): EditorNode | null => {
  const preview = editor.selection.preview.drag;
  const nodeUpdate = preview?.resize?.nodeUpdate;

  if (!nodeUpdate) {
    return null;
  }

  const isTargeted = preview.nodeIdSet
    ? preview.nodeIdSet.has(nodeId)
    : Boolean(preview.nodeIds?.includes(nodeId));

  if (!isTargeted) {
    return null;
  }

  const node = editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  return mergeNodeUpdate(node, nodeUpdate);
};

export const selectNodeArtState = (
  editor: Editor,
  state: EditorState,
  nodeId: string,
  previewNode: EditorNode | null = null
) => {
  const isEditingText = state.editingNodeId === nodeId && !previewNode;
  const node = previewNode || editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  if (node.type === "group") {
    return getGroupNodeArtState(editor, state, nodeId);
  }

  const geometry = getArtGeometry(editor, nodeId, previewNode, isEditingText);
  const bbox = geometry?.bbox ||
    editor.nodes.getRenderFrame(nodeId)?.bounds || {
      height: 0,
      maxX: 0,
      maxY: 0,
      minX: 0,
      minY: 0,
      width: 0,
    };
  const fallbackText = editor.nodes.fonts.getTextFallbackPreview(
    node,
    geometry
  );
  const paintNode = previewNode
    ? node
    : editor.selection.colors.getPaintNode(nodeId) || node;

  return {
    bbox,
    effects:
      node.type === "image"
        ? null
        : editor.appearance.effects.getLeafPresentation(
            paintNode,
            geometry ??
              ({
                bbox,
                paths: [],
                ready: false,
              } as NonNullable<typeof geometry>)
          ),
    fallbackPaint: fallbackText
      ? editor.appearance.getNodePrimaryPaint(paintNode)
      : null,
    fallbackText,
    image: node.type === "image" ? node : null,
    isEditing: state.editingNodeId === nodeId && !isEditingText,
    isEditingText,
    isInteractionProxy: false,
    objects: editor.appearance.buildObjects(paintNode, geometry),
    opacity: getNodeOpacity(node),
    ready: Boolean(geometry?.ready),
    renderTree: null,
  };
};

export const selectNodeArtInputs = (
  editor: Editor,
  state: EditorState,
  nodeId: string
) => {
  const node = editor.nodes.get(nodeId);
  const nodeFontRevision =
    node?.type === "text" ? editor.nodes.fonts.getFontRevision(node.font) : 0;

  return {
    editingNodeId: state.editingNodeId,
    editingText: state.editingNodeId === nodeId ? state.editingText : null,
    fontRevision: nodeFontRevision,
    revision: editor.nodes.getArtRevision(nodeId),
  };
};

export const getMemoizedNodeArtState = (
  editor: Editor,
  nodeId: string,
  _artInputs: unknown,
  _revision = 0,
  previewNode: EditorNode | null = null
) => {
  return selectNodeArtState(editor, editor.getState(), nodeId, previewNode);
};

const getArtGeometry = (
  editor: Editor,
  nodeId: string,
  previewNode: EditorNode | null,
  isEditingText: boolean
) => {
  if (isEditingText) {
    return (
      editor.tools.textEditing.previewGeometry ||
      editor.nodes.getRenderGeometry(nodeId)
    );
  }

  return previewNode
    ? editor.nodes.buildPreviewGeometry(previewNode)
    : editor.nodes.getRenderGeometry(nodeId);
};
