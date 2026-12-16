import {
  canonicalizeTreeOrder,
  type NodeDocument,
} from "@punchpress/punch-schema";
import {
  withoutOrphanClipFlags,
  withoutVectorChildEffects,
} from "../../../appearance";

const availableNodeIdsByNodes = new WeakMap<
  readonly NodeDocument[],
  ReadonlySet<string>
>();

export const getAvailableNodeIdSet = (
  nodes: readonly NodeDocument[]
): ReadonlySet<string> => {
  const cached = availableNodeIdsByNodes.get(nodes);

  if (cached) {
    return cached;
  }

  const ids = new Set<string>();

  for (const node of nodes) {
    ids.add(node.id);
  }

  availableNodeIdsByNodes.set(nodes, ids);

  return ids;
};

export const normalizeStoreNodes = (
  previousNodes: readonly NodeDocument[],
  nextNodes: NodeDocument[]
): NodeDocument[] => {
  if (
    previousNodes.length === nextNodes.length &&
    hasSameTreeStructure(previousNodes, nextNodes)
  ) {
    return nextNodes;
  }

  return withoutOrphanClipFlags(
    withoutVectorChildEffects(canonicalizeTreeOrder(nextNodes))
  );
};

const hasSameTreeStructure = (
  previousNodes: readonly NodeDocument[],
  nextNodes: readonly NodeDocument[]
) => {
  for (let index = 0; index < nextNodes.length; index += 1) {
    const previous = previousNodes[index];
    const next = nextNodes[index];

    if (previous === next) {
      continue;
    }

    if (
      previous.id !== next.id ||
      previous.parentId !== next.parentId ||
      previous.type !== next.type
    ) {
      return false;
    }

    const previousClipped = "clipped" in previous && Boolean(previous.clipped);
    const nextClipped = "clipped" in next && Boolean(next.clipped);

    if (previousClipped !== nextClipped) {
      return false;
    }

    const previousEffects =
      "effects" in previous ? previous.effects : undefined;
    const nextEffects = "effects" in next ? next.effects : undefined;

    if (previousEffects !== nextEffects && nextEffects?.length) {
      return false;
    }
  }

  return true;
};
