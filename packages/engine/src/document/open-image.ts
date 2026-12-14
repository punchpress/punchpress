import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";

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

  editor.nodes.insert([imageNode], { at: { x: width / 2, y: height / 2 } });
  editor.history.reset();
  editor.document.markSaved();

  if (artboardId) {
    editor.viewport.scheduleFocus([artboardId], {
      paddingX: width * 0.1,
      paddingY: height * 0.1,
    });
  }

  return artboardId;
};
