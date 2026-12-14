import { useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

export const useEditorPenPreviewRevision = (isPenToolActive: boolean) => {
  const editor = useEditor();

  useSyncExternalStore(
    (listener: () => void) =>
      editor.selection.preview.subscribeInteraction(listener),
    () =>
      isPenToolActive ? editor.selection.preview.getInteractionRevision() : 0,
    () => 0
  );
};
