import type { Editor } from "@punchpress/engine";
import { useEffect, useState } from "react";

export const useCanvasHostElement = (editor: Editor) => {
  const [hostElement, setHostElement] = useState<HTMLElement | null>(
    editor.hostRef
  );

  useEffect(() => {
    setHostElement(editor.hostRef);
  }, [editor]);

  return hostElement;
};
