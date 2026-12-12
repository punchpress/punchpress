import type { Editor } from "@punchpress/engine";
import { showEditorToast } from "@/components/ui/editor-toasts";

export const runPixelSelectionAction = (
  editor: Editor,
  label: string,
  action: () => unknown
) => {
  Promise.resolve()
    .then(action)
    .catch((error) => {
      console.error(error);
      showEditorToast(editor, {
        message: `${label} failed: ${
          error instanceof Error ? error.message : "Unknown error."
        }`,
        priority: "high",
        type: "error",
      });
    });
};
