import { useEffect, useEffectEvent } from "react";
import { useEditor } from "../editor-react/use-editor";
import { useContainer } from "./container-context";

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
