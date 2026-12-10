import type { Editor } from "@punchpress/engine";
import { showEditorToast } from "@/components/ui/editor-toasts";

// Pixel commands settle asynchronously (PNG encode, raster prep); surface a
// failure as a toast instead of an unhandled rejection.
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
