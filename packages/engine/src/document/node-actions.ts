import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { placeNodesInArtboardAt, type Point } from "../nodes";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";
import { isSelected } from "../selection";
import { duplicateClipboardContent } from "./clipboard/clipboard-actions";
import type { NodeUpdater } from "./state/store/editor-store-types";

export const deleteSelected = (editor: Editor) => {
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().deleteSelected();
  });
};

export const deleteNode = (editor: Editor, nodeId: string) => {
  editor.tools.textEditing.finishIfNeeded();
  if (editor.nodes.isLocked(nodeId)) return;
  if (isSelected(editor, nodeId)) {
    deleteSelected(editor);
    return;
  }

  editor.run(() => {
    editor.getState().deleteNodeById(nodeId);
  });
};

export const duplicate = (editor: Editor, nodeId?: string | null) => {
  editor.tools.textEditing.finishIfNeeded();
  if (!nodeId || isSelected(editor, nodeId)) {
    if (editor.selection.ids.length === 0) {
      return;
    }

    duplicateClipboardContent(editor, editor.selection.ids);
    return;
  }

  duplicateClipboardContent(editor, [nodeId]);
};

export const duplicateForDrag = (editor: Editor, nodeId?: string | null) => {
  editor.tools.textEditing.finishIfNeeded();
  if (!nodeId || isSelected(editor, nodeId)) {
    if (editor.selection.ids.length === 0) {
      return;
    }

    duplicateClipboardContent(editor, editor.selection.ids, {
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
    editor.tools.textEditing.finishIfNeeded();
    if (editor.selection.ids.length < 2) {
      return;
    }

    editor.run(() => {
      editor.getState().groupSelectedNodes();
    });
  });
};

export const ungroup = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentUngroupApply, () => {
    editor.tools.textEditing.finishIfNeeded();
    const targetNodeId =
      nodeId && editor.nodes.isGroup(nodeId) ? nodeId : editor.selection.id;

    if (!(targetNodeId && editor.nodes.isGroup(targetNodeId))) {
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
    editor.tools.textEditing.finishIfNeeded();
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
  if (editor.nodes.isLocked(nodeId) || editor.nodes.isLocked(parentId)) return;
  measurePerf(PERF_SPANS.documentReparentApply, () => {
    editor.tools.textEditing.finishIfNeeded();
    editor.run(() => {
      const node = editor.nodes.get(nodeId);
      const writable =
        node?.type === "image" && editor.nodes.getOwningFrame(node.id)
          ? editor.raster.getWritableBounds(node.id)
          : null;

      editor.getState().moveNodeToParent(nodeId, parentId, beforeNodeId);

      if (!writable || editor.nodes.getOwningFrame(nodeId)) return;
      const detached = editor.raster.getWritableBounds(nodeId);
      if (
        detached &&
        detached.x === writable.x &&
        detached.y === writable.y &&
        detached.width === writable.width &&
        detached.height === writable.height
      )
        return;

      editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) =>
        currentNode.type === "image"
          ? {
              ...currentNode,
              writableHeight: writable.height,
              writableWidth: writable.width,
              writableX: writable.x,
              writableY: writable.y,
            }
          : currentNode
      );
    });
  });
};

export const renameLayer = (editor: Editor, nodeId: string, name: string) => {
  const nextName = name.trim();
  if (nextName && !editor.nodes.isLocked(nodeId))
    updateNode(editor, nodeId, { name: nextName });
};

export const toggleLayerLock = (editor: Editor, nodeId: string) => {
  const layer = editor.nodes.get(nodeId);
  if (!layer || editor.nodes.isLocked(layer.parentId)) return;
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (node: NodeDocument) => ({
      ...node,
      locked: !node.locked,
    }));
    if (!layer.locked)
      editor.selection.set(
        editor.selection.ids.filter((id) => !editor.nodes.isLocked(id))
      );
  });
};

export const toggleVisibility = (editor: Editor, nodeId: string) => {
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().toggleNodeVisibilityById(nodeId);
  });
};

export const sendToBack = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentReorderApply, () => {
    editor.tools.textEditing.finishIfNeeded();
    if (
      !nodeId ||
      (isSelected(editor, nodeId) && editor.selection.ids.length > 1)
    ) {
      if (editor.selection.ids.length === 0) {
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
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    const unlock =
      typeof updater !== "function" &&
      updater.locked === false &&
      Object.keys(updater).length === 1;
    if (unlock || !editor.nodes.isLocked(nodeId))
      editor.getState().updateNodeById(nodeId, updater);
  });
};

export const updateNodes = (
  editor: Editor,
  nodeIds: readonly string[],
  updater: NodeUpdater
) => {
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().updateNodesById(
      nodeIds.filter((id) => !editor.nodes.isLocked(id)),
      updater
    );
  });
};

export const updateSelectedNode = (editor: Editor, updater: NodeUpdater) => {
  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().updateSelectedNode(updater);
  });
};

export const insertNodes = (
  editor: Editor,
  nodes: NodeDocument[],
  { at = null }: { at?: Point | null } = {}
) => {
  editor.tools.textEditing.finishIfNeeded();
  if (!(Array.isArray(nodes) && nodes.length > 0)) {
    return;
  }

  const placedNodes = at ? placeNodesInArtboardAt(editor, nodes, at) : nodes;

  editor.run(() => {
    editor.getState().insertNodes(placedNodes);
  });
};

export const addEmptyLayer = (editor: Editor) => {
  editor.tools.textEditing.finishIfNeeded();
  let nodeId: string | null = null;

  editor.run(() => {
    const frame = editor.nodes.getOwningFrame(editor.nodes.activeLayerId);
    const parentId =
      frame && !frame.locked && editor.nodes.isEffectivelyVisible(frame.id)
        ? frame.id
        : undefined;
    nodeId = editor.getState().addEmptyNode(parentId);
  });

  return nodeId;
};

export const bringToFront = (editor: Editor, nodeId?: string | null) => {
  measurePerf(PERF_SPANS.documentReorderApply, () => {
    editor.tools.textEditing.finishIfNeeded();
    if (
      !nodeId ||
      (isSelected(editor, nodeId) && editor.selection.ids.length > 1)
    ) {
      if (editor.selection.ids.length === 0) {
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
