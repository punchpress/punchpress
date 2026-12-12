import { useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

export const useEditorPenPreviewRevision = (isPenToolActive: boolean) => {
  const editor = useEditor();

  useSyncExternalStore(
    (listener: () => void) => editor.subscribeInteractionPreview(listener),
    () => (isPenToolActive ? editor.getInteractionPreviewRevision() : 0),
    () => 0
  );
};
