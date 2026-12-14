import type {
  AppearanceList,
  AppearanceSlot,
  FillLayer,
  StrokeLayer,
} from "@punchpress/engine";
import { createContext, useCallback, useContext } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useEditorValue } from "../../../../editor-react/use-editor-value";

interface AppearanceListContextValue {
  list: AppearanceList;
}

export const AppearanceListContext =
  createContext<AppearanceListContextValue | null>(null);

export const useAppearanceList = () => {
  const value = useContext(AppearanceListContext);

  if (!value) {
    throw new Error("Appearance.Item must render inside Appearance.List.");
  }

  return value.list;
};

export const useAppearanceLayerValue = <T>(
  layerId: string,
  read: (layer: FillLayer | StrokeLayer) => T
): T | null => {
  const list = useAppearanceList();

  return useEditorValue((editor, state) => {
    const resolved = editor.appearance.getLayer(
      list,
      layerId,
      state.selectedNodeIds
    );

    return resolved ? read(resolved.layer) : null;
  });
};

export const useAppearanceLayerSlot = (layerId: string) => {
  const editor = useEditor();
  const list = useAppearanceList();

  return useCallback((): AppearanceSlot | null => {
    return editor.appearance.getLayer(list, layerId)?.slot ?? null;
  }, [editor, layerId, list]);
};

export const useUpdateAppearanceLayer = (layerId: string) => {
  const editor = useEditor();
  const resolveSlot = useAppearanceLayerSlot(layerId);

  return useCallback(
    (patch: Parameters<typeof editor.appearance.updateLayer>[1]) => {
      const slot = resolveSlot();

      if (slot) {
        editor.appearance.updateLayer(slot, patch);
      }
    },
    [editor, resolveSlot]
  );
};
