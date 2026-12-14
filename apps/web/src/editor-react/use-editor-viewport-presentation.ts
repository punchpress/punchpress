import type { Editor } from "@punchpress/engine";
import { useCallback, useSyncExternalStore } from "react";

export const useLiveViewportPresentation = (editor: Editor) => {
  useSyncExternalStore(
    useCallback(
      (listener: () => void) => editor.viewport.subscribePresentation(listener),
      [editor]
    ),
    useCallback(() => editor.viewport.getPresentationRevision(), [editor]),
    () => 0
  );

  return editor.viewport.getState();
};
