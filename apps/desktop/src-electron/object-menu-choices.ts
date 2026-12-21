import type {
  DesktopEditorMenuState,
  DesktopEditorCommand,
  DesktopMenuChoiceState,
  DesktopVectorCompoundOperation,
  DesktopVectorFillRule,
  DesktopVectorStrokeLineCap,
  DesktopVectorStrokeLineJoin,
} from "@punchpress/desktop-ipc";
import type { MenuItemConstructorOptions } from "electron";

type ChoiceSubmenuValue =
  | DesktopVectorCompoundOperation
  | DesktopVectorFillRule
  | DesktopVectorStrokeLineCap
  | DesktopVectorStrokeLineJoin;

interface ChoiceOption<Value extends ChoiceSubmenuValue> {
  command: DesktopEditorCommand;
  label: string;
  value: Value;
}

const FILL_RULE_OPTIONS: ChoiceOption<DesktopVectorFillRule>[] = [
  {
    command: {
      propertyId: "fillRule",
      type: "selection-property",
      value: "nonzero",
    },
    label: "Use Non-Zero Winding Fill Rule",
    value: "nonzero",
  },
  {
    command: {
      propertyId: "fillRule",
      type: "selection-property",
      value: "evenodd",
    },
    label: "Use Even-Odd Fill Rule",
    value: "evenodd",
  },
];

const STROKE_CAP_OPTIONS: ChoiceOption<DesktopVectorStrokeLineCap>[] = [
  {
    command: {
      propertyId: "strokeLineCap",
      type: "selection-property",
      value: "butt",
    },
    label: "Butt Cap",
    value: "butt",
  },
  {
    command: {
      propertyId: "strokeLineCap",
      type: "selection-property",
      value: "round",
    },
    label: "Round Cap",
    value: "round",
  },
  {
    command: {
      propertyId: "strokeLineCap",
      type: "selection-property",
      value: "square",
    },
    label: "Projecting Cap",
    value: "square",
  },
];

const STROKE_JOIN_OPTIONS: ChoiceOption<DesktopVectorStrokeLineJoin>[] = [
  {
    command: {
      propertyId: "strokeLineJoin",
      type: "selection-property",
      value: "miter",
    },
    label: "Miter Join",
    value: "miter",
  },
  {
    command: {
      propertyId: "strokeLineJoin",
      type: "selection-property",
      value: "round",
    },
    label: "Round Join",
    value: "round",
  },
  {
    command: {
      propertyId: "strokeLineJoin",
      type: "selection-property",
      value: "bevel",
    },
    label: "Bevel Join",
    value: "bevel",
  },
];

const COMPOUND_OPERATION_OPTIONS: ChoiceOption<DesktopVectorCompoundOperation>[] =
  [
    {
      command: { type: "vector-compound-operation", value: "unite" },
      label: "Unite",
      value: "unite",
    },
    {
      command: { type: "vector-compound-operation", value: "subtract" },
      label: "Subtract",
      value: "subtract",
    },
    {
      command: { type: "vector-compound-operation", value: "intersect" },
      label: "Intersect",
      value: "intersect",
    },
    {
      command: { type: "vector-compound-operation", value: "exclude" },
      label: "Exclude",
      value: "exclude",
    },
  ];

const buildChoiceSubmenu = <Value extends ChoiceSubmenuValue>(
  state: DesktopMenuChoiceState<Value> | null | undefined,
  options: ChoiceOption<Value>[],
  sendEditorCommand: (command: DesktopEditorCommand) => void
): MenuItemConstructorOptions[] => {
  if (!state) {
    return [{ enabled: false, label: "Unavailable" }];
  }

  return options.map((option) => ({
    checked: !state.isMixed && state.value === option.value,
    click: () => sendEditorCommand(option.command),
    enabled: state.enabled,
    label: option.label,
    type: "radio",
  }));
};

export const isSubmenuEnabled = (submenu: MenuItemConstructorOptions[]) => {
  return submenu.some((item) => item.enabled !== false);
};

export const buildObjectChoiceSubmenus = (
  objectMenuState: Pick<
    DesktopEditorMenuState,
    "compoundOperation" | "vectorStyle"
  >,
  sendEditorCommand: (command: DesktopEditorCommand) => void
) => ({
  compoundOperationSubmenu: buildChoiceSubmenu(
    objectMenuState.compoundOperation,
    COMPOUND_OPERATION_OPTIONS,
    sendEditorCommand
  ),
  fillRuleSubmenu: buildChoiceSubmenu(
    objectMenuState.vectorStyle?.fillRule,
    FILL_RULE_OPTIONS,
    sendEditorCommand
  ),
  strokeCapSubmenu: buildChoiceSubmenu(
    objectMenuState.vectorStyle?.strokeLineCap,
    STROKE_CAP_OPTIONS,
    sendEditorCommand
  ),
  strokeJoinSubmenu: buildChoiceSubmenu(
    objectMenuState.vectorStyle?.strokeLineJoin,
    STROKE_JOIN_OPTIONS,
    sendEditorCommand
  ),
});
