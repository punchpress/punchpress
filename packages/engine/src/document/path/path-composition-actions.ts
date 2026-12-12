import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  getVectorChildPathNodes,
  isVectorPathComposition,
} from "../../nodes/vector/vector-path-composition";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";

export const setVectorPathComposition = (
  editor: Editor,
  nodeId: string,
  pathComposition: string | null | undefined
) => {
  if (!isVectorPathComposition(pathComposition)) {
    return false;
  }

  const vectorNode = editor.getNode(nodeId);

  if (vectorNode?.type !== "vector") {
    return false;
  }

  if (
    pathComposition !== "independent" &&
    getVectorChildPathNodes(editor, nodeId).length < 2
  ) {
    return false;
  }

  finishEditingIfNeeded(editor);

  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (node: NodeDocument) => {
      if (node.type !== "vector") {
        return node;
      }

      return {
        ...node,
        pathComposition,
      };
    });
  });

  return true;
};
