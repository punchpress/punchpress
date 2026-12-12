import type { Editor } from "../../editor";
import { getMaskableNode, type MaskableNode } from "./mask-target";

interface ClipFields {
  clipped?: boolean;
  parentId: string;
  type: string;
}

// The one rule for what a clipped layer can clip to: its nearest unclipped
// sibling below, unless that is an artboard. With no such base it paints
// unclipped, so the flag is dropped.
export const canBeClipBase = (node: { type: string }) =>
  node.type !== "artboard";

// Every document write passes through here (like vector-child effects), so
// reorders, deletes, pastes, and loads never leave a flag without a base;
// clipped layers whose base goes away clip to the next base below.
export const withoutOrphanClipFlags = <TNode extends object>(
  nodes: TNode[]
): TNode[] => {
  const hasBase = new Map<string, boolean>();
  let next: TNode[] | null = null;

  for (const [index, node] of (nodes as unknown as ClipFields[]).entries()) {
    if (!node.clipped) {
      hasBase.set(node.parentId, canBeClipBase(node));
      continue;
    }

    if (!hasBase.get(node.parentId)) {
      next ??= [...nodes];
      next[index] = withoutClipped(node) as unknown as TNode;
    }
  }

  return next ?? nodes;
};

// ⌥⌘G. Clips every target to the layer below it, or when all are already
// clipped, releases them. Releasing a layer in the middle of a clip group
// also releases the clipped layers above it (they would otherwise clip to
// it), as in Photoshop.
export const toggleClipping = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const targets = getClipTargets(editor, nodeIds);

  if (targets.length === 0) {
    return false;
  }

  const release = targets.every((node) => node.clipped);
  const changes = new Map<string, boolean>();

  for (const node of targets) {
    changes.set(node.id, !release);

    if (release) {
      for (const nodeId of getClippedAbove(editor, node)) {
        changes.set(nodeId, false);
      }
    }
  }

  editor.run(() => {
    for (const [nodeId, clipped] of changes) {
      editor.getState().updateNodeById(nodeId, { clipped });
    }
  });
  return true;
};

// What ⌥⌘G would do to these layers: the menu label, or null when none can
// clip.
export const getClippingAction = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
): "create" | "release" | null => {
  const targets = getClipTargets(editor, nodeIds);

  if (targets.length === 0) {
    return null;
  }

  return targets.every((node) => node.clipped) ? "release" : "create";
};

const getClipTargets = (
  editor: Editor,
  nodeIds: readonly string[]
): MaskableNode[] => {
  const targets = nodeIds
    .map((nodeId) => getMaskableNode(editor, nodeId))
    .filter((node): node is MaskableNode => Boolean(node));
  const targetIds = new Set(targets.map((node) => node.id));

  return targets.filter((node) => hasClipBase(editor, node, targetIds));
};

// Whether `node` would have a base once `targetIds` are clipped.
const hasClipBase = (
  editor: Editor,
  node: MaskableNode,
  targetIds: ReadonlySet<string>
) => {
  const siblingIds = editor.getChildNodeIds(node.parentId);

  for (const nodeId of siblingIds
    .slice(0, siblingIds.indexOf(node.id))
    .reverse()) {
    const sibling = editor.getNode(nodeId);

    if (!(
      (sibling && "clipped" in sibling && sibling.clipped) ||
      targetIds.has(nodeId)
    )) {
      return Boolean(sibling) && canBeClipBase(sibling as { type: string });
    }
  }

  return false;
};

const withoutClipped = <TNode extends ClipFields>(node: TNode) =>
  Object.fromEntries(
    Object.entries(node).filter(([key]) => key !== "clipped")
  ) as TNode;

const getClippedAbove = (editor: Editor, node: MaskableNode) => {
  const siblingIds = editor.getChildNodeIds(node.parentId);
  const above: string[] = [];

  for (const nodeId of siblingIds.slice(siblingIds.indexOf(node.id) + 1)) {
    const sibling = editor.getNode(nodeId);

    if (!(sibling && "clipped" in sibling && sibling.clipped)) {
      break;
    }

    above.push(nodeId);
  }

  return above;
};
