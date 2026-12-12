import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";

export const exposesEditorAutomationHandle =
  import.meta.env.DEV || import.meta.env.VITE_PUNCHPRESS_PERF_BUILD === "1";

export const useEditorAutomationHandle = (editor: Editor) => {
  useEffect(() => {
    if (!exposesEditorAutomationHandle) {
      return;
    }

    window.__PUNCHPRESS_EDITOR__ = editor;

    return () => {
      if (window.__PUNCHPRESS_EDITOR__ === editor) {
        window.__PUNCHPRESS_EDITOR__ = undefined;
      }
    };
  }, [editor]);
};
