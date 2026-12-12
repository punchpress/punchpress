import type {
  DesktopMenuChoiceState,
  DesktopVectorCompoundOperation,
} from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import {
  getCompoundVectorOperationTarget,
  isBooleanVectorCompoundOperation,
} from "../../lib/vector-compound-operation";

export const getDesktopCompoundVectorSelection = (
  editor: Editor,
  selectedNodeIds = editor.selectedNodeIds
) => {
  if (selectedNodeIds.length !== 1) {
    return null;
  }

  return getCompoundVectorOperationTarget(editor, selectedNodeIds[0]);
};

export const getDesktopCompoundOperationState = (
  editor: Editor,
  selectedNodeIds = editor.selectedNodeIds
): DesktopMenuChoiceState<DesktopVectorCompoundOperation> | null => {
  const compoundSelection = getDesktopCompoundVectorSelection(
    editor,
    selectedNodeIds
  );

  if (!compoundSelection) {
    return null;
  }

  return {
    enabled: true,
    isMixed: false,
    value: isBooleanVectorCompoundOperation(compoundSelection.pathComposition)
      ? (compoundSelection.pathComposition as DesktopVectorCompoundOperation)
      : null,
  };
};
