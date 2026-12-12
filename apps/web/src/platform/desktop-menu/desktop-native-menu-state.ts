import type {
  DesktopAppMenuState,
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

// Fails to compile when the registry gains a command the menu mirror lacks.
const SELECT_COMMAND_IDS: readonly DesktopPixelSelectionCommand[] =
  SELECT_COMMANDS.map((command) => command.id);

export const getPixelSelectionCommandState = (editor: Editor) =>
  Object.fromEntries(
    SELECT_COMMAND_IDS.map((id) => [id, canRunSelectCommand(editor, id)])
  ) as Record<DesktopPixelSelectionCommand, boolean>;

// Everything but `pixelSelectionCommands`, which also change on the
// interaction preview channel and are read separately.
export const getDesktopAppMenuState = (
  editor: Editor,
  selectedNodeIds: string[]
): Omit<DesktopAppMenuState, "pixelSelectionCommands"> => {
  const selectionProperties =
    editor.getSelectionPropertiesSnapshot(selectedNodeIds).selectionProperties;
  const selectedNode = selectionProperties.selectedNode;
  const fillRule = getChoiceState<DesktopVectorFillRule>(
    selectionProperties.properties.fillRule
  );
  const compoundOperation = getDesktopCompoundOperationState(
    editor,
    selectedNodeIds
  );
  const primaryStroke = fillRule
    ? editor.getPrimaryStrokeStyle(selectedNodeIds)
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
    canFlip: editor.canFlip(selectedNodeIds),
    canJoinCurves: editor.canJoinCurves(selectedNodeIds),
    compoundOperation:
      getChoiceState<DesktopVectorCompoundOperation>(compoundOperation),
    canMakeCompoundPath: editor.canMakeCompoundPath(selectedNodeIds),
    canMergeCurves: editor.canMergeCurves(selectedNodeIds),
    canReleaseCompoundPath: editor.canReleaseCompoundPath(selectedNodeIds),
    canSeparateCurves: editor.canSeparateCurves(selectedNodeIds),
    clippingAction: editor.getClippingAction(selectedNodeIds),
    selectedNodeType: selectedNode?.type || null,
    selectionKind: selectionProperties.selectionKind,
    snappingEnabled: editor.snappingEnabled,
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
