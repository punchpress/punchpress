import type { Effect } from "@punchpress/engine";
import { useCallback } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";

export const useEffectValue = <T>(
  effectId: string,
  read: (effect: Effect) => T
): T | null => {
  return useEditorValue((editor, state) => {
    const resolved = editor.appearance.effects.get(
      effectId,
      state.selectedNodeIds
    );

    return resolved ? read(resolved.effect) : null;
  });
};

export const useEffectIndex = (effectId: string) => {
  const editor = useEditor();

  return useCallback(() => {
    return editor.appearance.effects.get(effectId)?.index ?? null;
  }, [editor, effectId]);
};

export const useUpdateEffect = (effectId: string) => {
  const editor = useEditor();
  const resolveIndex = useEffectIndex(effectId);

  return useCallback(
    (patch: Parameters<typeof editor.appearance.effects.update>[1]) => {
      const index = resolveIndex();

      if (index !== null) {
        editor.appearance.effects.update(index, patch);
      }
    },
    [editor, resolveIndex]
  );
};
