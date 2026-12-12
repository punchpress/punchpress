import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { placeNodesInArtboardAt } from "../nodes/placement/artboard-insert";
import type { Point } from "../nodes/primitives/geometry-types";
import { isSelected } from "../selection/selection-actions";
import { getImageLocalClipBounds } from "../tools/brush-target";
import { finishEditingIfNeeded } from "../tools/editing/editing-actions";
import { duplicateClipboardContent } from "./clipboard/clipboard-actions";
import { measurePerf } from "./perf/perf-hooks";
import { PERF_SPANS } from "./perf/perf-labels";
import type { NodeUpdater } from "./state/store/editor-store-types";

export const deleteSelected = (editor: Editor) => {
  finishEditingIfNeeded(editor);
  editor.run(() => {
    editor.getState().deleteSelected();
  });
};

export const deleteNode = (editor: Editor, nodeId: string) => {
  finishEditingIfNeeded(editor);
  if (isSelected(editor, nodeId)) {
    deleteSelected(editor);
    return;
  }

  editor.run(() => {
    editor.getState().deleteNodeById(nodeId);
  });
};

export const duplicate = (editor: Editor, nodeId?: string | null) => {
  finishEditingIfNeeded(editor);
  if (!nodeId || isSelected(editor, nodeId)) {
    if (editor.selectedNodeIds.length === 0) {
      return;
    }

    duplicateClipboardContent(editor, editor.selectedNodeIds);
    return;
  }

  duplicateClipboardContent(editor, [nodeId]);
};

export const duplicateForDrag = (editor: Editor, nodeId?: string | null) => {
  finishEditingIfNeeded(editor);
  if (!nodeId || isSelected(editor, nodeId)) {
    if (editor.selectedNodeIds.length === 0) {
      return;
    }

    duplicateClipboardContent(editor, editor.selectedNodeIds, {
      offset: { x: 0, y: 0 },
    });
    return;
  }

  duplicateClipboardContent(editor, [nodeId], {
    offset: { x: 0, y: 0 },
  });
};

export const groupSelected = (editor: Editor) => {
  measurePerf(PERF_SPANS.documentGroupApply, () => {
    finishEditingIfNeeded(editor);
    if (editor.selectedNodeIds.length < 2) {
      return;
    }

    editor.run(() => {
      editor.getState().groupSelectedNodes();
    });
  });
};

export const ungroup = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentUngroupApply, () => {
    finishEditingIfNeeded(editor);
    const targetNodeId =
      nodeId && editor.isGroupNode(nodeId) ? nodeId : editor.selectedNodeId;

    if (!(targetNodeId && editor.isGroupNode(targetNodeId))) {
      return;
    }

    editor.run(() => {
      editor.getState().ungroupNodeById(targetNodeId);
    });
  });
};

export const setNodeOrder = (
  editor: Editor,
  nodeIds: readonly string[],
  parentId?: string
) => {
  measurePerf(PERF_SPANS.documentReorderApply, () => {
    finishEditingIfNeeded(editor);
    editor.run(() => {
      editor.getState().setNodeOrder(nodeIds, parentId);
    });
  });
};

export const moveNodeToParent = (
  editor: Editor,
  nodeId: string,
  parentId: string,
  beforeNodeId?: string | null
) => {
  measurePerf(PERF_SPANS.documentReparentApply, () => {
    finishEditingIfNeeded(editor);
    editor.run(() => {
      const node = editor.getNode(nodeId);
      const previousFrameBounds =
        node?.type === "image" ? getImageLocalClipBounds(editor, node) : null;

      editor.getState().moveNodeToParent(nodeId, parentId, beforeNodeId);

      const movedNode = editor.getNode(nodeId);
      const remainsFrameOwned =
        movedNode?.type === "image"
          ? getImageLocalClipBounds(editor, movedNode)
          : null;

      if (!(
        movedNode?.type === "image" &&
        previousFrameBounds &&
        !remainsFrameOwned
      )) {
        return;
      }

      editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) =>
        currentNode.type === "image"
          ? {
              ...currentNode,
              writableHeight:
                previousFrameBounds.maxY - previousFrameBounds.minY,
              writableWidth:
                previousFrameBounds.maxX - previousFrameBounds.minX,
              writableX: previousFrameBounds.minX,
              writableY: previousFrameBounds.minY,
            }
          : currentNode
      );
    });
  });
};

export const renameGroup = (editor: Editor, nodeId: string, name: string) => {
  const nextName = typeof name === "string" ? name.trim() : "";
  const node = editor.getNode(nodeId);

  if (!(
    (node?.type === "artboard" ||
      node?.type === "group" ||
      node?.type === "vector") &&
    nextName.length > 0
  )) {
    return;
  }

  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (!(
        currentNode.type === "artboard" ||
        currentNode.type === "group" ||
        currentNode.type === "vector"
      )) {
        return currentNode;
      }

      return {
        ...currentNode,
        name: nextName,
      };
    });
  });
};

export const toggleVisibility = (editor: Editor, nodeId: string) => {
  finishEditingIfNeeded(editor);
  editor.run(() => {
    editor.getState().toggleNodeVisibilityById(nodeId);
  });
};

export const sendToBack = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentReorderApply, () => {
    finishEditingIfNeeded(editor);
    if (
      !nodeId ||
      (isSelected(editor, nodeId) && editor.selectedNodeIds.length > 1)
    ) {
      if (editor.selectedNodeIds.length === 0) {
        return;
      }

      editor.run(() => {
        editor.getState().sendSelectedNodesToBack();
      });
      return;
    }

    editor.run(() => {
      editor.getState().sendNodeToBack(nodeId);
    });
  });
};

export const updateNode = (
  editor: Editor,
  nodeId: string,
  updater: NodeUpdater
) => {
  finishEditingIfNeeded(editor);
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, updater);
  });
};

export const updateNodes = (
  editor: Editor,
  nodeIds: readonly string[],
  updater: NodeUpdater
) => {
  finishEditingIfNeeded(editor);
  editor.run(() => {
    editor.getState().updateNodesById(nodeIds, updater);
  });
};

export const updateSelectedNode = (editor: Editor, updater: NodeUpdater) => {
  finishEditingIfNeeded(editor);
  editor.run(() => {
    editor.getState().updateSelectedNode(updater);
  });
};

export const insertNodes = (
  editor: Editor,
  nodes: NodeDocument[],
  { at = null }: { at?: Point | null } = {}
) => {
  finishEditingIfNeeded(editor);
  if (!(Array.isArray(nodes) && nodes.length > 0)) {
    return;
  }

  const placedNodes = at ? placeNodesInArtboardAt(editor, nodes, at) : nodes;

  editor.run(() => {
    editor.getState().insertNodes(placedNodes);
  });
};

export const addEmptyLayer = (editor: Editor) => {
  finishEditingIfNeeded(editor);
  let nodeId: string | null = null;

  editor.run(() => {
    nodeId = editor.getState().addEmptyNode();
  });

  return nodeId;
};

export const bringToFront = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentReorderApply, () => {
    finishEditingIfNeeded(editor);
    if (
      !nodeId ||
      (isSelected(editor, nodeId) && editor.selectedNodeIds.length > 1)
    ) {
      if (editor.selectedNodeIds.length === 0) {
        return;
      }

      editor.run(() => {
        editor.getState().bringSelectedNodesToFront();
      });
      return;
    }

    editor.run(() => {
      editor.getState().bringNodeToFront(nodeId);
    });
  });
};
