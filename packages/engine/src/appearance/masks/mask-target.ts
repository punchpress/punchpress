import type {
  ArtboardNodeDocument,
  EmptyNodeDocument,
  LayerMaskDocument,
  NodeDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

// Which part of a layer Brush, Eraser, and path tools edit, and whose mask is
// shown alone. Both are session state: they never save or enter undo.

export type MaskPart = "content" | "mask" | "vectorMask";

export type MaskableNode = Exclude<
  NodeDocument,
  ArtboardNodeDocument | EmptyNodeDocument
> & {
  clipped?: boolean;
  mask?: LayerMaskDocument | null;
  vectorMask?: VectorMaskDocument | null;
};

export interface MaskTarget {
  nodeId: string;
  part: MaskPart;
}

const MASKABLE_TYPES = new Set([
  "group",
  "image",
  "path",
  "shape",
  "text",
  "vector",
]);

// Paths inside a vector are drawn by the vector, so the vector takes the mask.
const isMaskableNode = (
  editor: Editor,
  node: NodeDocument | null | undefined
): node is MaskableNode =>
  Boolean(
    node &&
    MASKABLE_TYPES.has(node.type) &&
    editor.getNode(node.parentId)?.type !== "vector"
  );

export const getMaskableNode = (
  editor: Editor,
  nodeId: string | null | undefined = editor.activeLayerId
): MaskableNode | null => {
  const node = nodeId ? editor.getNode(nodeId) : null;

  return isMaskableNode(editor, node) ? node : null;
};

const hasPart = (
  node:
    | NodeDocument
    | { id: string; mask?: unknown; vectorMask?: unknown }
    | null
    | undefined,
  part: MaskPart
): boolean =>
  Boolean(node) &&
  (part === "content" ||
    Boolean(node && part in node && (node as MaskableNode)[part]));

// The active layer's edit target; a stored target on another layer, or on a
// mask that no longer exists, falls back to the layer's content.
export const getMaskTarget = (editor: Editor): MaskTarget | null => {
  const nodeId = editor.activeLayerId;

  if (!nodeId) {
    return null;
  }

  const stored = editor.getState().maskTarget as MaskTarget | null;
  const node = editor.getNode(nodeId);

  return stored && stored.nodeId === nodeId && hasPart(node, stored.part)
    ? stored
    : { nodeId, part: "content" };
};

export const editMask = (
  editor: Editor,
  part: MaskPart,
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  if (!(node && hasPart(node, part))) {
    return false;
  }

  if (editor.activeLayerId !== node.id) {
    editor.select(node.id);
  }

  editor.getState().setMaskTarget({ nodeId: node.id, part });

  if (part === "content") {
    editor.getState().setMaskView(null);
  }

  return true;
};

// Keeps the session's mask state pointing at masks that exist: the edit
// target belongs to the active layer (choosing another layer edits its
// content, a simplification of Photoshop's per-layer targets), and the
// viewed mask must still be there. Returns only what changed.
export const reconcileMaskSession = (
  state: {
    activeLayerId: string | null;
    maskTarget: MaskTarget | null;
    maskView: string | null;
  },
  nodes: readonly { id: string; mask?: unknown; vectorMask?: unknown }[]
) => {
  const findNode = (nodeId: string) => nodes.find((node) => node.id === nodeId);
  const { maskTarget, maskView } = state;
  const patch: { maskTarget?: null; maskView?: null } = {};

  if (
    maskTarget &&
    !(
      maskTarget.nodeId === state.activeLayerId &&
      hasPart(findNode(maskTarget.nodeId), maskTarget.part)
    )
  ) {
    patch.maskTarget = null;
  }

  if (maskView && !hasPart(findNode(maskView), "mask")) {
    patch.maskView = null;
  }

  return patch;
};

export const getMaskView = (editor: Editor): string | null => {
  const nodeId = editor.getState().maskView as string | null;
  const node = nodeId ? editor.getNode(nodeId) : null;

  return nodeId && node && "mask" in node && node.mask ? nodeId : null;
};

export const viewMask = (editor: Editor, nodeId: string | null) => {
  const node = nodeId !== null ? editor.getNode(nodeId) : null;

  if (nodeId !== null && !(node && "mask" in node && node.mask)) {
    return false;
  }

  editor.getState().setMaskView(nodeId);
  return true;
};
