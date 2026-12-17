import type {
  NodeDocument,
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  createDefaultVectorContainerNode,
  getPathNodeContours,
  getVectorChildPathNodes,
  getVectorPathComposition,
  isBooleanPathComposition,
} from "../../nodes";

const hasSameParent = (pathNodes: readonly PathNodeDocument[]) => {
  const firstParentId = pathNodes[0]?.parentId;

  return Boolean(
    firstParentId &&
    pathNodes.every((pathNode) => pathNode.parentId === firstParentId)
  );
};

const isVectorParent = (editor: Editor, parentId: string) => {
  return editor.nodes.get(parentId)?.type === "vector";
};

const isClosedPathNode = (pathNode: PathNodeDocument) => {
  return getPathNodeContours(pathNode).every((contour) => contour.closed);
};

const isReleasablePathVector = (
  node: VectorNodeDocument | null | undefined
) => {
  const pathComposition = getVectorPathComposition(node);

  return Boolean(
    node?.compoundWrapper || isBooleanPathComposition(pathComposition)
  );
};

const getCompoundablePathSelection = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
): PathNodeDocument[] | null => {
  const selectedNodes = nodeIds
    .map((nodeId) => editor.nodes.get(nodeId))
    .filter((node): node is NodeDocument => Boolean(node));

  if (selectedNodes.length === 1 && selectedNodes[0]?.type === "vector") {
    const vectorNode = selectedNodes[0];
    const pathNodes = getVectorChildPathNodes(editor, vectorNode.id);

    return pathNodes.length >= 2 &&
      pathNodes.every(isClosedPathNode) &&
      getVectorPathComposition(vectorNode) === "independent"
      ? pathNodes
      : null;
  }

  if (!(
    selectedNodes.length >= 2 &&
    selectedNodes.every(
      (node): node is PathNodeDocument => node.type === "path"
    )
  )) {
    return null;
  }

  const pathNodes = selectedNodes;

  if (!(hasSameParent(pathNodes) && pathNodes.every(isClosedPathNode))) {
    return null;
  }

  const parentId = pathNodes[0].parentId;

  if (!isVectorParent(editor, parentId)) {
    return pathNodes;
  }

  const parentVectorNode = editor.nodes.get(parentId);
  const allChildPathNodes = getVectorChildPathNodes(editor, parentId);

  return parentVectorNode?.type === "vector" &&
    allChildPathNodes.length === pathNodes.length &&
    getVectorPathComposition(parentVectorNode) === "independent"
    ? pathNodes
    : null;
};

const getReleasablePathSelection = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
): { pathNodes: PathNodeDocument[]; vectorNode: VectorNodeDocument } | null => {
  const selectedNodes = nodeIds
    .map((nodeId) => editor.nodes.get(nodeId))
    .filter((node): node is NodeDocument => Boolean(node));

  if (selectedNodes.length === 1 && selectedNodes[0]?.type === "vector") {
    const vectorNode = selectedNodes[0];
    const pathNodes = getVectorChildPathNodes(editor, vectorNode.id);

    return pathNodes.length > 0 && isReleasablePathVector(vectorNode)
      ? { pathNodes, vectorNode }
      : null;
  }

  if (!(
    selectedNodes.length >= 1 &&
    selectedNodes.every(
      (node): node is PathNodeDocument => node.type === "path"
    )
  )) {
    return null;
  }

  const pathNodes = selectedNodes;

  if (!(
    hasSameParent(pathNodes) && isVectorParent(editor, pathNodes[0].parentId)
  )) {
    return null;
  }

  const vectorNode = editor.nodes.get(pathNodes[0].parentId);

  return vectorNode?.type === "vector" && isReleasablePathVector(vectorNode)
    ? {
        pathNodes: getVectorChildPathNodes(editor, pathNodes[0].parentId),
        vectorNode,
      }
    : null;
};

export const canMakeCompoundPath = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return Boolean(getCompoundablePathSelection(editor, nodeIds));
};

export const makeCompoundPath = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const pathNodes = getCompoundablePathSelection(editor, nodeIds);

  if (pathNodes) {
    editor.tools.textEditing.finishIfNeeded();

    editor.run(() => {
      if (isVectorParent(editor, pathNodes[0].parentId)) {
        editor
          .getState()
          .updateNodeById(pathNodes[0].parentId, (node: NodeDocument) => {
            if (node.type !== "vector") {
              return node;
            }

            return {
              ...node,
              pathComposition: "unite",
            };
          });

        return;
      }

      const vectorNode: VectorNodeDocument = {
        ...createDefaultVectorContainerNode(),
        compoundWrapper: true,
        name: "Compound",
        parentId: pathNodes[0].parentId,
        pathComposition: "unite",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
      };

      const selectedPaths = new Map(pathNodes.map((path) => [path.id, path]));
      const orderedPaths = editor.nodes
        .getChildIds(vectorNode.parentId)
        .flatMap((id) => selectedPaths.get(id) ?? []);
      editor.getState().replaceNodeBlocks(
        orderedPaths.map((pathNode) => pathNode.id),
        [
          vectorNode,
          ...orderedPaths.map((pathNode) => ({
            ...pathNode,
            parentId: vectorNode.id,
          })),
        ]
      );
      editor.selection.set([vectorNode.id]);
    });

    return true;
  }

  return false;
};

export const canReleaseCompoundPath = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return Boolean(getReleasablePathSelection(editor, nodeIds));
};

export const releaseCompoundPath = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const pathSelection = getReleasablePathSelection(editor, nodeIds);

  if (pathSelection) {
    editor.tools.textEditing.finishIfNeeded();

    editor.run(() => {
      if (pathSelection.vectorNode?.compoundWrapper) {
        editor.getState().replaceNodeBlocks(
          [pathSelection.vectorNode.id],
          pathSelection.pathNodes.map((pathNode) => {
            return {
              ...pathNode,
              parentId: pathSelection.vectorNode.parentId,
            };
          })
        );

        editor.selection.set(
          pathSelection.pathNodes.map((pathNode) => pathNode.id)
        );
        return;
      }

      editor
        .getState()
        .updateNodeById(pathSelection.vectorNode.id, (node: NodeDocument) => {
          if (node.type !== "vector") {
            return node;
          }

          return {
            ...node,
            compoundWrapper: false,
            pathComposition: "independent",
          };
        });
    });

    return true;
  }

  return false;
};
