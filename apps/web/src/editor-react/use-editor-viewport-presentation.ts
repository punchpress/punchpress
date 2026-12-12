import type { Editor } from "@punchpress/engine";
import { useCallback, useSyncExternalStore } from "react";

export const useLiveViewportPresentation = (editor: Editor) => {
  useSyncExternalStore(
    useCallback(
      (listener: () => void) => editor.subscribeViewportPresentation(listener),
      [editor]
    ),
    useCallback(() => editor.getViewportPresentationRevision(), [editor]),
    () => 0
  );

  return editor.viewport;
};
