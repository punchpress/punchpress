import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export const shouldFitFirstAddedNode = (editor: Editor) => {
  return editor.nodes.all.every((node: NodeDocument) => node.type === "empty");
};

export const fitFirstAddedNode = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  if (!node) {
    return;
  }

  if (node.type === "artboard") {
    const bounds = editor.nodes.getWorldBounds(nodeId);

    if (!bounds) {
      return;
    }

    editor.viewport.focusBounds(bounds, {
      paddingX: bounds.width * 0.1,
      paddingY: bounds.height * 0.1,
    });
    return;
  }

  editor.viewport.scheduleFocus([nodeId]);
};
