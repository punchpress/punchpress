import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createHeadlessPaperCompiler } from "../../headless-paper-compiler";
import type { PaperPathLike, PaperScopeLike } from "../../nodes";
import {
  createPaperItemFromSource,
  performBooleanOperation,
} from "./path-boolean-paper";
import {
  createBooleanResultNodes,
  getBooleanSourceSelection,
  getOperandLabelReplacements,
  isBooleanOperation,
} from "./path-boolean-selection";

const paperCompiler = createHeadlessPaperCompiler();

export const canApplyBooleanOperation = (
  editor: Editor,
  operation: string,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  if (!isBooleanOperation(operation)) {
    return false;
  }

  return Boolean(getBooleanSourceSelection(editor, nodeIds));
};

export const applyBooleanOperation = (
  editor: Editor,
  operation: string,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  if (!isBooleanOperation(operation)) {
    return false;
  }

  const selection = getBooleanSourceSelection(editor, nodeIds);

  if (!selection) {
    return false;
  }

  editor.tools.textEditing.finishIfNeeded();
  editor.tools.pathEditing.stop();

  const resultNodes = paperCompiler.run((rawScope) => {
    const scope = rawScope as PaperScopeLike;
    const sourceItems = selection.sources
      .map((source) => createPaperItemFromSource(scope, source))
      .filter((item): item is PaperPathLike => Boolean(item));

    if (sourceItems.length !== selection.sources.length) {
      return [];
    }

    const resultItem = performBooleanOperation(operation, sourceItems);

    if (!resultItem) {
      return [];
    }

    return createBooleanResultNodes(editor, resultItem, selection);
  });

  if (resultNodes.length === 0) {
    return false;
  }

  editor.run(() => {
    if (
      selection.parentId &&
      editor.nodes.get(selection.parentId)?.type === "vector"
    ) {
      editor
        .getState()
        .updateNodeById(selection.parentId, (node: NodeDocument) => {
          if (node.type !== "vector") {
            return node;
          }

          return {
            ...node,
            compoundWrapper: false,
            pathComposition:
              resultNodes.length > 1 ? "compound-fill" : "independent",
          };
        });
    }

    editor.nodeTree.inheritGeneratedLayerLabels(
      editor.nodes.all,
      getOperandLabelReplacements(selection, resultNodes)
    );
    const operandIds = selection.sources.map(({ node }) => node.id);
    editor.getState().replaceNodeBlocks(operandIds, resultNodes);

    if (
      selection.parentId &&
      editor.nodes.get(selection.parentId)?.type === "vector"
    ) {
      editor.selection.set([selection.parentId]);
    }
  });

  return true;
};
