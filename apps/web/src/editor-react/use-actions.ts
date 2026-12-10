import { ACTIONS } from "@punchpress/engine";
import { useMemo } from "react";
import { useEditor } from "./use-editor";
import { useValue } from "./use-value";

export interface ActionItem {
  checked?: boolean;
  enabled: boolean;
  id: string;
  kbd: string;
  label: string;
  run: () => void;
}

// Editor commands with their enabled state, from the engine's action table.
export const useActions = (): ActionItem[] => {
  const editor = useEditor();
  const states = useValue((current) =>
    ACTIONS.map((action) => [
      action.isEnabled(current),
      action.isChecked?.(current),
    ])
  );

  return useMemo(
    () =>
      ACTIONS.map((action, index) => ({
        checked: states[index][1],
        enabled: Boolean(states[index][0]),
        id: action.id,
        kbd: action.kbd,
        label: action.label,
        run: () => action.run(editor),
      })),
    [editor, states]
  );
};

export const useCanUndo = () => useValue((editor) => Boolean(editor.canUndo));

export const useCanRedo = () => useValue((editor) => Boolean(editor.canRedo));
