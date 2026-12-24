import { useEffectEvent, useLayoutEffect } from "react";
import { useBeforeEveryPaint } from "./use-before-every-paint";
import { useEditor } from "./use-editor";

export const useViewportPresentationSync = (apply: () => void) => {
  const editor = useEditor();
  const onPresentation = useEffectEvent(apply);

  useBeforeEveryPaint(apply);
  useLayoutEffect(
    () => editor.viewport.subscribePresentation(() => onPresentation()),
    [editor]
  );
};
