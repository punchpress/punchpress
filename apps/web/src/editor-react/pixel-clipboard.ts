import type { Editor } from "@punchpress/engine";
import { showEditorToast } from "@/components/ui/editor-toasts";

/**
 * ⌘C / ⌘X on a Pixel Selection. Extracting pixels is async, so the event
 * cannot fill `clipboardData`; instead the ClipboardItem is written inside
 * the user gesture with promised blobs that resolve once the engine has the
 * pixels. Cut clears the pixels only after the write lands. Returns false
 * when the event belongs to node copy.
 */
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
    cut
      ? cut.then(
          (result: { commit: () => void; content: unknown } | null) =>
            result?.content
        )
      : editor.pixelSelection.copy()
  ).then((payload) => {
    if (!payload) {
      throw new Error("Nothing to copy.");
    }

    return payload;
  });
  const item = new ClipboardItem({
    "text/html": content.then(
      (payload) => new Blob([toHtml(payload)], { type: "text/html" })
    ),
    "text/plain": content.then(() => new Blob([" "], { type: "text/plain" })),
  });

  navigator.clipboard
    .write([item])
    .then(() =>
      cut?.then((result: { commit: () => void; content: unknown } | null) =>
        result?.commit()
      )
    )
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
