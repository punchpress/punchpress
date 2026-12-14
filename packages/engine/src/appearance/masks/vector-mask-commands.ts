import type {
  NodeDocument,
  PathNodeDocument,
  VectorContourDocument,
  VectorMaskDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import { invertMatrix, multiplyMatrix } from "../../affine-matrix";
import type { Editor } from "../../editor";
import {
  type MaskSettingsPatch,
  NEW_MASK_SETTINGS,
  patchMaskSettings,
  transformContours,
} from "./mask-link";
import { getContentMatrix } from "./mask-space";
import { getMaskableNode, type MaskableNode } from "./mask-target";

export type VectorMaskSource = "hide" | "path" | "reveal";

export const addVectorMask = (
  editor: Editor,
  from: VectorMaskSource,
  nodeId?: string
) => {
  const plan = getVectorMaskPlan(editor, from, nodeId);

  if (!plan) {
    return false;
  }

  const { node, sources } = plan;
  const paths: PathNodeDocument[] = sources.flatMap((source) =>
    source.type === "vector"
      ? editor.nodes
          .getChildIds(source.id)
          .map((childId: string) => editor.nodes.get(childId))
          .filter(
            (child: NodeDocument | null): child is PathNodeDocument =>
              child?.type === "path"
          )
      : [source]
  );
  const vectorMask: VectorMaskDocument = {
    ...NEW_MASK_SETTINGS,
    contours: getContoursInContentSpace(editor, node, paths),
    fillRule: paths[0]?.fillRule ?? "nonzero",
    invert: from === "reveal",
  };

  editor.run(() => {
    editor.getState().updateNodeById(node.id, (current: NodeDocument) => ({
      ...current,
      vectorMask,
    }));

    for (const source of sources) {
      editor.getState().deleteNodeById(source.id);
    }
  });
  editor.selection.select(node.id);
  editor.getState().setMaskTarget({ nodeId: node.id, part: "vectorMask" });
  return true;
};

export const getVectorMaskPlan = (
  editor: Editor,
  from: VectorMaskSource,
  nodeId?: string
) => {
  const sources = from === "path" ? getPathSources(editor, nodeId) : [];
  const isSource = (id: string) => sources.some((source) => source.id === id);
  const targetId =
    nodeId ??
    (from === "path"
      ? editor.selection.ids.find((id: string) => !isSource(id))
      : editor.nodes.activeLayerId);
  const node = targetId ? getMaskableNode(editor, targetId) : null;

  if (
    !node ||
    node.vectorMask ||
    (from === "path" && (sources.length === 0 || isSource(node.id)))
  ) {
    return null;
  }

  return { node, sources };
};

export const deleteVectorMask = (
  editor: Editor,
  nodeId: string | null | undefined = editor.nodes.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(node?.vectorMask) && setNodeVectorMask(editor, node!.id, null);
};

export const setVectorMask = (
  editor: Editor,
  patch: MaskSettingsPatch & { invert?: boolean },
  nodeId: string | null | undefined = editor.nodes.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  if (!node?.vectorMask) {
    return false;
  }

  const next = patchMaskSettings(editor, node, node.vectorMask, patch);

  return setNodeVectorMask(
    editor,
    node.id,
    patch.invert === undefined ? next : { ...next, invert: patch.invert }
  );
};

const setNodeVectorMask = (
  editor: Editor,
  nodeId: string,
  vectorMask: VectorMaskDocument | null
) => {
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (node: NodeDocument) => ({
      ...node,
      vectorMask,
    }));
  });
  return true;
};

const getPathSources = (
  editor: Editor,
  nodeId?: string
): (PathNodeDocument | VectorNodeDocument)[] =>
  editor.selection.ids
    .map((id: string) => editor.nodes.get(id))
    .filter(
      (
        node: NodeDocument | null
      ): node is PathNodeDocument | VectorNodeDocument =>
        Boolean(
          node &&
          node.id !== nodeId &&
          (node.type === "path" || node.type === "vector")
        )
    );

const getPathContours = (path: PathNodeDocument): VectorContourDocument[] => {
  if (Array.isArray(path.contours) && path.contours.length > 0) {
    return path.contours;
  }

  const legacy = path as PathNodeDocument & {
    closed?: boolean;
    segments?: VectorContourDocument["segments"];
  };

  return [
    {
      closed: Boolean(legacy.closed),
      segments: legacy.segments || [],
    },
  ];
};

const getContoursInContentSpace = (
  editor: Editor,
  node: MaskableNode,
  paths: readonly PathNodeDocument[]
) => {
  const fromDocument = invertMatrix(getContentMatrix(editor, node));

  if (!fromDocument) {
    return [];
  }

  return paths.flatMap((path) =>
    transformContours(
      getPathContours(path),
      multiplyMatrix(fromDocument, getContentMatrix(editor, path))
    )
  );
};
