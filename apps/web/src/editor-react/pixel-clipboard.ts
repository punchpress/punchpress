import type { Editor } from "@punchpress/engine";
import { showEditorToast } from "@/components/ui/editor-toasts";

export const writePixelClipboard = (
  editor: Editor,
  event: ClipboardEvent,
  kind: "copy" | "cut",
  toHtml: (content: unknown) => string
) => {
  if (!(
    editor.pixelSelection.canEditPixels &&
    typeof ClipboardItem !== "undefined" &&
    navigator.clipboard?.write
  )) {
    return false;
  }

  event.preventDefault();

  const cut = kind === "cut" ? editor.pixelSelection.cut() : null;
  const content = Promise.resolve(
    cut ? cut.then((result) => result?.content) : editor.pixelSelection.copy()
  ).then((payload) => {
    if (!payload) {
      throw new Error("Nothing to copy.");
    }

    return payload;
  });
  // WARNING: Write the ClipboardItem now, with promised blobs. Waiting for the pixels first ends the user gesture and the browser refuses the copy (2026-12).
  const item = new ClipboardItem({
    "image/png": content.then(async (payload) =>
      (await fetch(payload.nodes[0].src)).blob()
    ),
    "text/html": content.then(
      (payload) => new Blob([toHtml(payload)], { type: "text/html" })
    ),
    "text/plain": content.then(() => new Blob([" "], { type: "text/plain" })),
  });

  navigator.clipboard
    .write([item])
    .then(() => cut?.then((result) => result?.commit()))
    .catch((error) => {
      console.error(error);
      showEditorToast(editor, {
        message: `${kind === "cut" ? "Cut" : "Copy"} failed: ${
          error instanceof Error ? error.message : "Unknown clipboard error."
        }`,
        priority: "high",
        type: "error",
      });
    });

  return true;
};
