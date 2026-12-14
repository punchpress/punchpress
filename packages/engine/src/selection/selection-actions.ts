import type { Editor } from "../editor";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";

const getResolvedNodeIds = (
  editor: Editor,
  nodeIds: readonly (string | null | undefined)[]
): string[] => {
  let shouldExitFocusedGroup = false;

  const resolvedNodeIds = nodeIds
    .map((nodeId) => {
      if (
        editor.selection.focusedGroupId &&
        nodeId &&
        nodeId !== editor.selection.focusedGroupId &&
        !editor.nodes.isDescendantOf(nodeId, editor.selection.focusedGroupId)
      ) {
        shouldExitFocusedGroup = true;
      }

      return nodeId ? editor.nodes.getSelectionTargetId(nodeId) : null;
    })
    .filter((nodeId): nodeId is string => Boolean(nodeId))
    .filter((nodeId, index, values) => values.indexOf(nodeId) === index);

  if (shouldExitFocusedGroup) {
    editor.selection.setFocusedGroup(null);
  }

  return resolvedNodeIds;
};

export const clearSelection = (editor: Editor) => {
  return measurePerf(PERF_SPANS.selectionClearApply, () => {
    measurePerf(PERF_SPANS.selectionClearFinishEditing, () =>
      editor.tools.textEditing.finishIfNeeded()
    );

    if (editor.selection.focusedGroupId) {
      measurePerf(PERF_SPANS.selectionClearFocusedGroup, () =>
        editor.getState().setFocusedGroupId(null)
      );
    }

    measurePerf(PERF_SPANS.selectionClearStore, () =>
      editor.getState().clearSelection()
    );
  });
};

export const clearSelectionPreservingFocus = (editor: Editor) => {
  return measurePerf(PERF_SPANS.selectionClearApply, () => {
    measurePerf(PERF_SPANS.selectionClearFinishEditing, () =>
      editor.tools.textEditing.finishIfNeeded()
    );
    measurePerf(PERF_SPANS.selectionClearStore, () =>
      editor.getState().clearSelection()
    );
  });
};

export const select = (editor: Editor, nodeId: string | null | undefined) => {
  if (!nodeId) {
    clearSelection(editor);
    return;
  }

  const resolvedNodeId = getResolvedNodeIds(editor, [nodeId])[0] || null;
  if (!resolvedNodeId) {
    return;
  }

  if (
    editor.tools.textEditing.nodeId &&
    editor.tools.textEditing.nodeId !== resolvedNodeId
  ) {
    editor.tools.textEditing.finalize();
  }

  editor.getState().selectNode(resolvedNodeId);
};

export const setSelectedNodes = (
  editor: Editor,
  nodeIds: readonly (string | null | undefined)[]
) => {
  return measurePerf(PERF_SPANS.selectionSelectApply, () => {
    const resolvedNodeIds = measurePerf(
      PERF_SPANS.selectionTargetsResolve,
      () => getResolvedNodeIds(editor, nodeIds)
    );

    if (
      editor.tools.textEditing.nodeId &&
      (resolvedNodeIds.length !== 1 ||
        resolvedNodeIds[0] !== editor.tools.textEditing.nodeId)
    ) {
      measurePerf(PERF_SPANS.selectionFinalizeEditing, () =>
        editor.tools.textEditing.finalize()
      );
    }

    measurePerf(PERF_SPANS.selectionStoreSelect, () =>
      editor.getState().selectNodes(resolvedNodeIds)
    );
  });
};

export const toggleSelection = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  if (!nodeId) {
    return;
  }

  const resolvedNodeId = getResolvedNodeIds(editor, [nodeId])[0] || null;
  if (!resolvedNodeId) {
    return;
  }

  if (editor.tools.textEditing.nodeId) {
    editor.tools.textEditing.finalize();
  }

  editor.getState().toggleNodeSelection(resolvedNodeId);
};

export const deselect = (editor: Editor, nodeId?: string | null) => {
  if (!nodeId) {
    clearSelection(editor);
    return;
  }

  if (!isSelected(editor, nodeId)) {
    return;
  }

  setSelectedNodes(
    editor,
    editor.selection.ids.filter(
      (selectedNodeId: string) => selectedNodeId !== nodeId
    )
  );
};

export const ensureSelected = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  const resolvedNodeId = getResolvedNodeIds(editor, [nodeId])[0] || null;

  if (!resolvedNodeId || isSelected(editor, resolvedNodeId)) {
    return;
  }

  select(editor, resolvedNodeId);
};

export const isSelected = (editor: Editor, nodeId: string) => {
  return editor.selection.ids.includes(nodeId);
};
