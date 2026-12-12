import type { Editor } from "../editor";
import { buildAppearanceObjects } from "./appearance-render-plan";
import type { AppearancePath } from "./appearance-types";

type StyledPath = AppearancePath & { styleNodeId?: string };

export const getRenderedAppearanceObject = (editor: Editor, nodeId: string) => {
  for (const ownerId of getAppearanceOwnerIds(editor, nodeId)) {
    const object = buildAppearanceObjects(
      editor.getNode(ownerId),
      editor.getNodeRenderGeometry(ownerId),
      (id) => editor.getNode(id)
    ).find((candidate) => candidate.styleNodeId === nodeId);

    if (object) {
      return object;
    }
  }

  return null;
};

export const getRenderedAppearancePaths = (editor: Editor, nodeId: string) => {
  for (const ownerId of getAppearanceOwnerIds(editor, nodeId)) {
    const paths: readonly StyledPath[] | undefined = editor.getNode(ownerId)
      ? editor.getNodeRenderGeometry(ownerId)?.paths
      : undefined;
    const owned = paths?.filter((path) => {
      return (path.styleNodeId ?? ownerId) === nodeId;
    });

    if (owned?.length) {
      return owned;
    }
  }

  return null;
};

const getAppearanceOwnerIds = (editor: Editor, nodeId: string) => {
  const node = editor.getNode(nodeId);
  const parent = node ? editor.getNode(node.parentId) : null;

  return parent?.type === "vector" ? [parent.id, nodeId] : [nodeId];
};
