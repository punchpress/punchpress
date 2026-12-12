import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";

/**
 * Turns a decoded image node into the content of a fresh document: one
 * transparent artboard sized to the image, with the image placed inside it.
 * The result is the document's starting point, so it is saved state with
 * no undo history (like opening a file).
 */
export const openImage = (
  editor: Editor,
  imageNode: ImageNodeDocument,
  { name }: { name: string }
) => {
  const { height, width } = imageNode;
  let artboardId: string | null = null;

  editor.run(() => {
    artboardId = editor
      .getState()
      .addArtboardNode(
        { x: 0, y: 0 },
        { patch: { background: null, height, name, width } }
      );
  });

  editor.insertNodes([imageNode], { at: { x: width / 2, y: height / 2 } });
  editor.resetHistory();
  editor.markDocumentSaved();

  if (artboardId) {
    editor.scheduleViewportFocus([artboardId], {
      paddingX: width * 0.1,
      paddingY: height * 0.1,
    });
  }

  return artboardId;
};
