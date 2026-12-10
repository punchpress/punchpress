import { getMaskableNode } from "./mask-target";

interface ClipFields {
  clipped?: boolean;
  parentId: string;
}

// The bottom child of a parent has nothing to clip to. Every document write
// passes through here (like vector-child effects), so reorders, deletes, and
// loads never leave a bottom child flagged.
export const withoutBottomClipFlags = <TNode extends object>(
  nodes: TNode[]
): TNode[] => {
  const seenParents = new Set<string>();
  let next: TNode[] | null = null;

  for (const [index, node] of (nodes as unknown as ClipFields[]).entries()) {
    if (seenParents.has(node.parentId)) {
      continue;
    }

    seenParents.add(node.parentId);

    if (node.clipped) {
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
  editor,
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
  editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
): "create" | "release" | null => {
  const targets = getClipTargets(editor, nodeIds);

  if (targets.length === 0) {
    return null;
  }

  return targets.every((node) => node.clipped) ? "release" : "create";
};

const getClipTargets = (editor, nodeIds: readonly string[]) =>
  nodeIds
    .map((nodeId) => getMaskableNode(editor, nodeId))
    .filter((node) => node && !isBottomChild(editor, node));

const withoutClipped = <TNode extends ClipFields>(node: TNode) =>
  Object.fromEntries(
    Object.entries(node).filter(([key]) => key !== "clipped")
  ) as TNode;

const isBottomChild = (editor, node) =>
  editor.getChildNodeIds(node.parentId)[0] === node.id;

const getClippedAbove = (editor, node) => {
  const siblingIds = editor.getChildNodeIds(node.parentId);
  const above: string[] = [];

  for (const nodeId of siblingIds.slice(siblingIds.indexOf(node.id) + 1)) {
    if (!editor.getNode(nodeId)?.clipped) {
      break;
    }

    above.push(nodeId);
  }

  return above;
};
