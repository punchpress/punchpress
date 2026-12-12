import {
  buildAppearanceObjects,
  type Editor,
  getLeafEffectPresentation,
  getNodeAppearance,
  getPrimaryPaint,
} from "@punchpress/engine";
import { getGroupNodeArtState, getNodeOpacity } from "./node-render-tree";

type EditorNode = NonNullable<ReturnType<Editor["getNode"]>>;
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
  const preview = editor.selectionDragPreview;
  const resize = preview?.resize;
  const nodeUpdate = resize?.nodeUpdate;
  const node = editor.getNode(nodeId);

  if (!(node && nodeUpdate && preview?.nodeIds?.includes(nodeId))) {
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
  const node = previewNode || editor.getNode(nodeId);

  if (!node) {
    return null;
  }

  if (node.type === "group") {
    return getGroupNodeArtState(editor, state, nodeId);
  }

  const geometry = getArtGeometry(editor, nodeId, previewNode, isEditingText);
  const bbox = geometry?.bbox ||
    editor.getNodeRenderFrame(nodeId)?.bounds || {
      height: 0,
      maxX: 0,
      maxY: 0,
      minX: 0,
      minY: 0,
      width: 0,
    };
  const fallbackText = editor.getTextFallbackPreview(node, geometry);
  const paintNode = previewNode ? node : editor.getPaintNode(nodeId) || node;

  return {
    bbox,
    // Shadows follow whatever geometry paints, including the live text edit.
    effects:
      node.type === "image"
        ? null
        : getLeafEffectPresentation(
            paintNode,
            geometry ??
              ({
                bbox,
                paths: [],
                ready: false,
              } as NonNullable<typeof geometry>)
          ),
    fallbackPaint: fallbackText
      ? getPrimaryPaint(getNodeAppearance(paintNode))
      : null,
    fallbackText,
    image: node.type === "image" ? node : null,
    // Text edits paint their live preview here; other edited art hides.
    isEditing: state.editingNodeId === nodeId && !isEditingText,
    isEditingText,
    isInteractionProxy: false,
    objects: buildAppearanceObjects(paintNode, geometry, (id) =>
      editor.getPaintNode(id)
    ),
    // Ancestor opacity lives on the group and artboard layers.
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
  return {
    editingNodeId: state.editingNodeId,
    editingText: state.editingNodeId === nodeId ? state.editingText : null,
    fontRevision: state.fontRevision,
    revision: editor.getNodeArtRevision(nodeId),
  };
};

// Inputs, preview revision, and paint preview are memo keys for the caller;
// the derivation reads live editor state.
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
      editor.editingPreviewGeometry || editor.getNodeRenderGeometry(nodeId)
    );
  }

  return previewNode
    ? editor.buildPreviewNodeGeometry(previewNode)
    : editor.getNodeRenderGeometry(nodeId);
};
