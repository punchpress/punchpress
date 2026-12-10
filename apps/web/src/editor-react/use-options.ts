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
  // Opens a scrub: writes until `commit()` land as one undo step.
  beginScrub: () => OptionScrub;
  set: (value: unknown) => void;
}

export interface OptionControlGroup extends Omit<OptionGroup, "options"> {
  options: OptionControl[];
}

// The active tool's options; null for tools without any.
export const useToolOptions = (): OptionControlGroup | null => {
  const editor = useEditor();
  // The engine returns the same group object until an option changes.
  const group = useValue((current) => current.getToolOptions(), Object.is);

  return useMemo(
    () => (group ? withControls(editor, "tool", group) : null),
    [editor, group]
  );
};

// The selection's options; empty unless a selecting tool is active.
export const useSelectionOptions = (): OptionControlGroup[] => {
  const editor = useEditor();
  const groups = useValue(
    (current) => current.getSelectionOptions(),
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
    beginScrub: () => editor.beginOptionScrub(scope, option.spec.id),
    set: (value: unknown) => editor.setOption(scope, option.spec.id, value),
  })),
});
