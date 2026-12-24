import { useLayoutEffect } from "react";
import { useLatestCallback } from "@/platform/use-latest-callback";
import { useBeforeEveryPaint } from "./use-before-every-paint";
import { useEditor } from "./use-editor";

export const useViewportPresentationSync = (apply: () => void) => {
  const editor = useEditor();
  const onPresentation = useLatestCallback(apply);

  useBeforeEveryPaint(apply);
  useLayoutEffect(
    () => editor.viewport.subscribePresentation(() => onPresentation()),
    [editor, onPresentation]
  );
};
