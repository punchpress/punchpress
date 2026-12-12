import type { NodeDocument } from "@punchpress/punch-schema";
import { canOwnEffects } from "../../appearance/effects/effect-model";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { supportsNodeProperty } from "../../nodes/node-property-support";
import { isContainerNode } from "../../nodes/node-tree";
import { getNodeColorFields } from "./paint-color-fields";

const MAX_VISIBLE_SELECTION_COLORS = 12;

export interface SelectionColorItem {
  fieldId: string;
  id: string;
  usageCount: number;
  value: string;
}

export interface SelectionColorChangeSession {
  baseValue: string;
  nodeIds: string[];
  selectionColorId: string;
  targetFieldKeysByNodeId: Map<string, string[]>;
}

const createSelectionColorId = (value: string) => {
  return JSON.stringify(value);
};

const createSelectionColorFieldId = (nodeId: string, fieldKey: string) => {
  return `${nodeId}:${fieldKey}`;
};

// The node as the live selection-color preview shows it: every previewed
// field rewritten to the preview value. Geometry is unaffected, so only paint
// re-renders. Returns the node itself when no preview targets it.
export const getSelectionColorPreviewNode = <
  TNode extends NodeDocument | null | undefined,
>(
  editor: Editor,
  node: TNode
): TNode => {
  const preview = editor.selectionColorPreviewState;
  const fieldKeys = node && preview?.targetFieldKeysByNodeId.get(node.id);

  if (!(node && preview && fieldKeys)) {
    return node;
  }

  let nextNode: NodeDocument = node;

  for (const field of getNodeColorFields(node)) {
    if (fieldKeys.includes(field.key) && field.value === preview.baseValue) {
      nextNode = {
        ...nextNode,
        ...field.setValue(nextNode, preview.value),
      } as NodeDocument;
    }
  }

  return nextNode as TNode;
};

const getSelectionColorTargetNodeIds = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const targetNodeIds: string[] = [];

  for (const nodeId of nodeIds) {
    const node = editor.getNode(nodeId);

    if (!node) {
      continue;
    }

    if (supportsSelectionColor(editor, node)) {
      targetNodeIds.push(node.id);
    }

    if (isContainerNode(node)) {
      targetNodeIds.push(...getDescendantNodeIds(editor, node.id));
      continue;
    }

    const targetNodeId = editor.getPathEditingTargetNodeId(node.id) || node.id;
    const targetNode = editor.getNode(targetNodeId);

    if (!targetNode) {
      continue;
    }

    if (supportsSelectionColor(editor, targetNode)) {
      targetNodeIds.push(targetNode.id);
    }

    if (isContainerNode(targetNode)) {
      targetNodeIds.push(...getDescendantNodeIds(editor, targetNode.id));
      continue;
    }

    if (!supportsSelectionColor(editor, targetNode)) {
      targetNodeIds.push(targetNode.id);
    }
  }

  return [...new Set(targetNodeIds)];
};

const supportsSelectionColor = (editor: Editor, node: NodeDocument) => {
  return (
    supportsNodeProperty(node, "background") ||
    supportsNodeProperty(node, "appearance") ||
    canOwnEffects(node, editor.getNode(node.parentId))
  );
};

// Every node below a container, nested containers included: groups and
// vectors own shadows of their own.
const getDescendantNodeIds = (editor: Editor, nodeId: string) => {
  const descendantNodeIds: string[] = [];
  const visit = (parentId: string) => {
    for (const childNodeId of editor.getChildNodeIds(parentId)) {
      descendantNodeIds.push(childNodeId);
      visit(childNodeId);
    }
  };

  visit(nodeId);

  return descendantNodeIds;
};

const shouldExposeSelectionColors = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  if (nodeIds.length > 1) {
    return true;
  }

  if (nodeIds.length !== 1) {
    return false;
  }

  return isContainerNode(editor.getNode(nodeIds[0]));
};

const resolveSelectionColor = (
  editor: Editor,
  selectionColorId: string,
  nodeIds: readonly string[]
) => {
  return getSelectionColors(editor, nodeIds).find((color) => {
    return color.id === selectionColorId;
  });
};

const resolveSelectionColorTargetFields = (
  editor: Editor,
  selectionColor: SelectionColorItem,
  nodeIds: readonly string[]
) => {
  const targetFieldKeysByNodeId = new Map<string, string[]>();

  for (const nodeId of getSelectionColorTargetNodeIds(editor, nodeIds)) {
    const node = editor.getNode(nodeId);

    if (!node) {
      continue;
    }

    const fieldKeys = getNodeColorFields(node)
      .filter((field) => field.value === selectionColor.value)
      .map((field) => field.key);

    if (fieldKeys.length > 0) {
      targetFieldKeysByNodeId.set(node.id, fieldKeys);
    }
  }

  return targetFieldKeysByNodeId;
};

export const getSelectionColors = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
): SelectionColorItem[] => {
  return measurePerf(PERF_SPANS.selectionAppearanceAggregate, () => {
    if (!shouldExposeSelectionColors(editor, nodeIds)) {
      return [];
    }

    const colorsById = new Map<string, SelectionColorItem>();

    for (const nodeId of measurePerf(
      PERF_SPANS.selectionAppearanceTargets,
      () => getSelectionColorTargetNodeIds(editor, nodeIds)
    )) {
      const node = editor.getNode(nodeId);

      if (!node) {
        continue;
      }

      for (const field of getNodeColorFields(node)) {
        const id = createSelectionColorId(field.value);
        const existingColor = colorsById.get(id);

        if (existingColor) {
          existingColor.usageCount += 1;
          continue;
        }

        colorsById.set(id, {
          fieldId: createSelectionColorFieldId(node.id, field.key),
          id,
          usageCount: 1,
          value: field.value,
        });

        if (colorsById.size > MAX_VISIBLE_SELECTION_COLORS) {
          return [...colorsById.values()].slice(
            0,
            MAX_VISIBLE_SELECTION_COLORS
          );
        }
      }
    }

    return [...colorsById.values()];
  });
};

export const beginSelectionColorChange = (
  editor: Editor,
  selectionColorId: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
): SelectionColorChangeSession | null => {
  return measurePerf(PERF_SPANS.selectionAppearanceChangeBegin, () => {
    const selectionColor = measurePerf(
      PERF_SPANS.selectionAppearanceChangeResolve,
      () => resolveSelectionColor(editor, selectionColorId, nodeIds)
    );

    if (!selectionColor) {
      return null;
    }

    const targetFieldKeysByNodeId = measurePerf(
      PERF_SPANS.selectionAppearanceChangeTargets,
      () => resolveSelectionColorTargetFields(editor, selectionColor, nodeIds)
    );

    if (targetFieldKeysByNodeId.size === 0) {
      return null;
    }

    return {
      baseValue: selectionColor.value,
      nodeIds: [...nodeIds],
      selectionColorId,
      targetFieldKeysByNodeId,
    };
  });
};

export const commitSelectionColorChange = (
  editor: Editor,
  session: SelectionColorChangeSession | null | undefined,
  value: string
) => {
  if (!session) {
    return false;
  }

  const targetNodeIds = [...session.targetFieldKeysByNodeId.keys()];

  if (targetNodeIds.length === 0) {
    return false;
  }

  measurePerf(PERF_SPANS.selectionAppearanceChangeCommit, () => {
    editor.updateNodes(targetNodeIds, (node: NodeDocument) => {
      const fieldKeys = session.targetFieldKeysByNodeId.get(node.id) || [];
      let nextNode: NodeDocument = node;
      let patch: Record<string, unknown> = {};

      for (const field of getNodeColorFields(node)) {
        if (
          !fieldKeys.includes(field.key) ||
          field.value !== session.baseValue
        ) {
          continue;
        }

        const fieldPatch = field.setValue(nextNode, value);

        nextNode = { ...nextNode, ...fieldPatch } as NodeDocument;
        patch = { ...patch, ...fieldPatch };
      }

      return patch;
    });
  });

  return true;
};

export const setSelectionColor = (
  editor: Editor,
  selectionColorId: string,
  value: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return measurePerf(PERF_SPANS.selectionAppearanceSet, () => {
    const session = beginSelectionColorChange(
      editor,
      selectionColorId,
      nodeIds
    );

    if (!session) {
      return false;
    }

    return commitSelectionColorChange(editor, session, value);
  });
};

export const updateSelectionColorChange = (
  editor: Editor,
  session: SelectionColorChangeSession | null | undefined,
  value: string
) => {
  if (!session) {
    return false;
  }

  editor.selectionColorPreviewState = {
    baseValue: session.baseValue,
    targetFieldKeysByNodeId: session.targetFieldKeysByNodeId,
    value,
  };
  editor.notifyInteractionPreviewChanged();

  return true;
};

export const cancelSelectionColorChange = (editor: Editor) => {
  if (!editor.selectionColorPreviewState) {
    return;
  }

  editor.selectionColorPreviewState = null;
  editor.notifyInteractionPreviewChanged();
};

export const getSelectionColorPreviewValue = (
  editor: Editor,
  nodeId: string,
  fieldKey: string,
  currentValue: string
) => {
  const preview = editor.selectionColorPreviewState;

  if (!preview || currentValue !== preview.baseValue) {
    return currentValue;
  }

  if (!preview.targetFieldKeysByNodeId.get(nodeId)?.includes(fieldKey)) {
    return currentValue;
  }

  return preview.value;
};

export const isSelectionColorPreviewAffectingNode = (
  editor: Editor,
  nodeId: string
) => {
  const preview = editor.selectionColorPreviewState;

  if (!preview) {
    return false;
  }

  if (preview.targetFieldKeysByNodeId.has(nodeId)) {
    return true;
  }

  for (const targetNodeId of preview.targetFieldKeysByNodeId.keys()) {
    if (editor.isDescendantOf(targetNodeId, nodeId)) {
      return true;
    }
  }

  return false;
};

export const getSelectionColorPreviewForNode = (
  editor: Editor,
  nodeId: string
) => {
  const preview = editor.selectionColorPreviewState;

  if (!(preview && isSelectionColorPreviewAffectingNode(editor, nodeId))) {
    return null;
  }

  return {
    baseValue: preview.baseValue,
    value: preview.value,
  };
};
