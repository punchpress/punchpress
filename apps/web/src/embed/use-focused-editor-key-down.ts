import { useEffect, useEffectEvent } from "react";
import { useEditor } from "../editor-react/use-editor";
import { useContainer } from "./container-context";

// Editor-scoped shortcuts (command menu, perf HUD, document commands) share
// the engine's rule: the owner document hears the key, and only the focused
// editor acts on it.
export const useFocusedEditorKeyDown = (
  onKeyDown: (event: KeyboardEvent) => void
) => {
  const editor = useEditor();
  const container = useContainer();
  const handleKeyDown = useEffectEvent(onKeyDown);

  useEffect(() => {
    const ownerDocument = container.ownerDocument;
    const listener = (event: KeyboardEvent) => {
      if (editor.getIsFocused()) {
        handleKeyDown(event);
      }
    };

    ownerDocument.addEventListener("keydown", listener);
    return () => {
      ownerDocument.removeEventListener("keydown", listener);
    };
  }, [container, editor]);
};
