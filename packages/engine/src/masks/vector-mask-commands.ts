import { getPathNodeContours } from "../nodes/path/path-contours";
import {
  invertMatrix,
  multiplyMatrix,
} from "../transform/node-transform-matrix";
import {
  type MaskSettingsPatch,
  NEW_MASK_SETTINGS,
  patchMaskSettings,
  transformContours,
} from "./mask-link";
import { getContentMatrix } from "./mask-space";
import { getMaskableNode } from "./mask-target";

export type VectorMaskSource = "hide" | "path" | "reveal";

// "path" is Photoshop's Layer > Vector Mask > Current Path: the selected
// paths (or vectors) become the mask of the other selected layer and are
// removed. Without `nodeId` the target is the selected layer that is not a
// path source.
export const addVectorMask = (
  editor,
  from: VectorMaskSource,
  nodeId?: string
) => {
  const plan = getVectorMaskPlan(editor, from, nodeId);

  if (!plan) {
    return false;
  }

  const { node, sources } = plan;
  const paths = sources.flatMap((source) =>
    source.type === "vector"
      ? editor
          .getChildNodeIds(source.id)
          .map((childId) => editor.getNode(childId))
          .filter((child) => child?.type === "path")
      : [source]
  );
  const vectorMask = {
    ...NEW_MASK_SETTINGS,
    contours: getContoursInContentSpace(editor, node, paths),
    fillRule: paths[0]?.fillRule ?? "nonzero",
    invert: from === "reveal",
  };

  editor.run(() => {
    editor
      .getState()
      .updateNodeById(node.id, (current) => ({ ...current, vectorMask }));

    for (const source of sources) {
      editor.getState().deleteNodeById(source.id);
    }
  });
  editor.select(node.id);
  editor.getState().setMaskTarget({ nodeId: node.id, part: "vectorMask" });
  return true;
};

// The layer that would take the vector mask and the paths it would consume,
// or null when the command does not apply.
export const getVectorMaskPlan = (
  editor,
  from: VectorMaskSource,
  nodeId?: string
) => {
  const sources = from === "path" ? getPathSources(editor, nodeId) : [];
  const isSource = (id: string) => sources.some((source) => source.id === id);
  const targetId =
    nodeId ??
    (from === "path"
      ? editor.selectedNodeIds.find((id) => !isSource(id))
      : editor.activeLayerId);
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

export const deleteVectorMask = (editor, nodeId = editor.activeLayerId) => {
  const node = getMaskableNode(editor, nodeId);

  return Boolean(node?.vectorMask) && setNodeVectorMask(editor, node.id, null);
};

export const setVectorMask = (
  editor,
  patch: MaskSettingsPatch & { invert?: boolean },
  nodeId = editor.activeLayerId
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

const setNodeVectorMask = (editor, nodeId: string, vectorMask) => {
  editor.run(() => {
    editor
      .getState()
      .updateNodeById(nodeId, (node) => ({ ...node, vectorMask }));
  });
  return true;
};

const getPathSources = (editor, nodeId?: string) =>
  editor.selectedNodeIds
    .map((id) => editor.getNode(id))
    .filter(
      (node) =>
        node &&
        node.id !== nodeId &&
        (node.type === "path" || node.type === "vector")
    );

const getContoursInContentSpace = (editor, node, paths) => {
  const fromDocument = invertMatrix(getContentMatrix(editor, node));

  if (!fromDocument) {
    return [];
  }

  return paths.flatMap((path) =>
    transformContours(
      getPathNodeContours(path),
      multiplyMatrix(fromDocument, getContentMatrix(editor, path))
    )
  );
};
