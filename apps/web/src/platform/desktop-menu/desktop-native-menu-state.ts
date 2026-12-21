import type {
  DesktopEditorMenuState,
  DesktopMenuChoiceState,
  DesktopPixelSelectionCommand,
  DesktopVectorCompoundOperation,
  DesktopVectorFillRule,
  DesktopVectorStrokeLineCap,
  DesktopVectorStrokeLineJoin,
} from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import {
  canRunSelectCommand,
  SELECT_COMMANDS,
} from "../../components/pixel-selection/select-commands";
import { getDesktopCompoundOperationState } from "./desktop-native-menu-compound";

const getChoiceState = <Value extends string>(
  property:
    | {
        isMixed: boolean;
        value: Value | null;
      }
    | null
    | undefined
): DesktopMenuChoiceState<Value> | null => {
  if (!property) {
    return null;
  }

  return {
    enabled: true,
    isMixed: property.isMixed,
    value: property.isMixed ? null : property.value,
  };
};

const SELECT_COMMAND_IDS: readonly DesktopPixelSelectionCommand[] =
  SELECT_COMMANDS.map((command) => command.id);

export const getPixelSelectionCommandState = (editor: Editor) =>
  Object.fromEntries(
    SELECT_COMMAND_IDS.map((id) => [id, canRunSelectCommand(editor, id)])
  ) as Record<DesktopPixelSelectionCommand, boolean>;

export const getDesktopAppMenuState = (
  editor: Editor,
  selectedNodeIds: string[]
): Omit<
  DesktopEditorMenuState,
  "pixelSelectionCommands" | "actions" | "choices"
> => {
  const selectionProperties =
    editor.selection.getPropertiesSnapshot(selectedNodeIds).selectionProperties;
  const selectedNode = selectionProperties.selectedNode;
  const fillRule = getChoiceState<DesktopVectorFillRule>(
    selectionProperties.properties.fillRule as
      | { isMixed: boolean; value: DesktopVectorFillRule }
      | undefined
  );
  const compoundOperation = getDesktopCompoundOperationState(
    editor,
    selectedNodeIds
  );
  const primaryStroke = fillRule
    ? editor.appearance.getPrimaryStrokeStyle(selectedNodeIds)
    : null;
  const strokeLineCap = getChoiceState<DesktopVectorStrokeLineCap>(
    primaryStroke
      ? { isMixed: primaryStroke.isCapMixed, value: primaryStroke.cap }
      : undefined
  );
  const strokeLineJoin = getChoiceState<DesktopVectorStrokeLineJoin>(
    primaryStroke
      ? { isMixed: primaryStroke.isJoinMixed, value: primaryStroke.join }
      : undefined
  );

  return {
    canDelete: selectionProperties.canDelete,
    canFlip: editor.selection.transform.canFlip(selectedNodeIds),
    canJoinCurves: editor.document.paths.canJoinCurves(selectedNodeIds),
    compoundOperation:
      getChoiceState<DesktopVectorCompoundOperation>(compoundOperation),
    canMakeCompoundPath: editor.document.paths.canMakeCompound(selectedNodeIds),
    canMergeCurves: editor.document.paths.canMergeCurves(selectedNodeIds),
    canReleaseCompoundPath:
      editor.document.paths.canReleaseCompound(selectedNodeIds),
    canSeparateCurves: editor.document.paths.canSeparateCurves(selectedNodeIds),
    clippingAction: editor.appearance.masks.getClippingAction(selectedNodeIds),
    selectedNodeType:
      (selectedNode?.type as DesktopEditorMenuState["selectedNodeType"]) ||
      null,
    selectionKind: selectionProperties.selectionKind,
    snappingEnabled: editor.selection.snappingEnabled,
    vectorStyle:
      fillRule || strokeLineCap || strokeLineJoin
        ? {
            fillRule,
            strokeLineCap,
            strokeLineJoin,
          }
        : null,
  };
};
