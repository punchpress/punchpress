import type {
  RenderComposite,
  RenderItem,
  RenderLayer,
  RenderTree,
} from "./render-tree";

export const isContainerItem = (
  item: RenderItem
): item is RenderComposite | RenderLayer =>
  item.kind === "layer" || item.kind === "composite";

const getItemKey = (item: RenderItem) => `${item.kind}:${item.nodeId}`;

const haveSameIds = (previous: string[], next: string[]) =>
  previous.length === next.length &&
  next.every((nodeId, position) => nodeId === previous[position]);

const haveSameValue = (previous: unknown, next: unknown) =>
  previous === next || JSON.stringify(previous) === JSON.stringify(next);

const shareItem = (
  previous: RenderItem | undefined,
  next: RenderItem,
  previousItems: Map<string, RenderItem>
): RenderItem => {
  if (!isContainerItem(next)) {
    return previous?.kind === next.kind ? previous : next;
  }

  if (!(previous && isContainerItem(previous) && previous.kind === next.kind)) {
    return {
      ...next,
      children: shareItems([], next.children, previousItems),
    };
  }

  const children = shareItems(previous.children, next.children, previousItems);
  const sameLayer =
    previous.kind !== "layer" ||
    next.kind !== "layer" ||
    (previous.blendMode === next.blendMode &&
      previous.opacity === next.opacity &&
      haveSameValue(previous.clip, next.clip) &&
      haveSameValue(previous.effects, next.effects));

  return children === previous.children && sameLayer
    ? previous
    : { ...next, children };
};

const shareItems = (
  previous: RenderItem[],
  next: RenderItem[],
  previousItems: Map<string, RenderItem>
): RenderItem[] => {
  const items = next.map((item) =>
    shareItem(previousItems.get(getItemKey(item)), item, previousItems)
  );

  return previous.length === items.length &&
    items.every((item, position) => item === previous[position])
    ? previous
    : items;
};

export const shareRenderTree = (
  previous: RenderTree,
  next: RenderTree
): RenderTree => {
  const previousItems = new Map<string, RenderItem>();

  const index = (items: RenderItem[]) => {
    for (const item of items) {
      previousItems.set(getItemKey(item), item);

      if (isContainerItem(item)) {
        index(item.children);
      }
    }
  };

  index(previous.items);

  const items = shareItems(previous.items, next.items, previousItems);

  if (items === previous.items) {
    return previous;
  }

  return {
    items,
    placedNodeIds: haveSameIds(previous.placedNodeIds, next.placedNodeIds)
      ? previous.placedNodeIds
      : next.placedNodeIds,
  };
};
