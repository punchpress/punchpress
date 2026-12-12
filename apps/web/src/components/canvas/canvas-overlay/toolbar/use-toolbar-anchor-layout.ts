import type { Editor } from "@punchpress/engine";
import { useState } from "react";
import { useResizeObserver } from "../../../../platform/use-resize-observer";

export const useToolbarAnchorLayout = (editor: Editor) => {
  const [, setLayoutRevision] = useState(0);

  useResizeObserver(
    editor.hostRef,
    () => {
      setLayoutRevision((revision) => revision + 1);
    },
    (host) => [
      host
        .closest("[data-designer-content]")
        ?.querySelector(".canvas-bottom-toolbar"),
    ]
  );
};
