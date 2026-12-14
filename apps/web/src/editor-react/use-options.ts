import type {
  Editor,
  OptionGroup,
  OptionScope,
  OptionScrub,
  OptionState,
} from "@punchpress/engine";
import { useMemo } from "react";
import { useEditor } from "./use-editor";
import { useValue } from "./use-value";

export interface OptionControl extends OptionState {
  beginScrub: () => OptionScrub;
  set: (value: unknown) => void;
}

export interface OptionControlGroup extends Omit<OptionGroup, "options"> {
  options: OptionControl[];
}

export const useToolOptions = (): OptionControlGroup | null => {
  const editor = useEditor();
  const group = useValue(
    (current) => current.document.options.getTool(),
    Object.is
  );

  return useMemo(
    () => (group ? withControls(editor, "tool", group) : null),
    [editor, group]
  );
};

export const useSelectionOptions = (): OptionControlGroup[] => {
  const editor = useEditor();
  const groups = useValue(
    (current) => current.document.options.getSelection(),
    Object.is
  );

  return useMemo(
    () => groups.map((group) => withControls(editor, "selection", group)),
    [editor, groups]
  );
};

const withControls = (
  editor: Editor,
  scope: OptionScope,
  group: OptionGroup
): OptionControlGroup => ({
  ...group,
  options: group.options.map((option) => ({
    ...option,
    beginScrub: () => editor.document.options.beginScrub(scope, option.spec.id),
    set: (value: unknown) =>
      editor.document.options.set(scope, option.spec.id, value),
  })),
});
