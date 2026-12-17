import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { Bounds } from "../primitives/geometry-types";
import { boundsIntersect, getSpatialIndex } from "../spatial-index";
import type {
  RenderComposite,
  RenderItem,
  RenderLayer,
  RenderTree,
} from "./render-tree";
import { isContainerItem, shareRenderTree } from "./share-render-tree";

const EMPTY_PINNED: ReadonlySet<string> = new Set();

const collectPinnedSets = (
  editor: Editor,
  pinnedNodeIds: ReadonlySet<string>
) => {
  const pinnedAncestors = new Set<string>();
  const pinnedSubtreeRoots = new Set<string>();

  for (const nodeId of pinnedNodeIds) {
    pinnedAncestors.add(nodeId);
    pinnedSubtreeRoots.add(nodeId);

    let current = editor.nodes.get(nodeId);
    while (current && current.parentId !== ROOT_PARENT_ID) {
      pinnedAncestors.add(current.parentId);
      current = editor.nodes.get(current.parentId);
    }
  }

  return { pinnedAncestors, pinnedSubtreeRoots };
};

const collectPlacedIds = (items: readonly RenderItem[], target: string[]) => {
  for (const item of items) {
    if (isContainerItem(item)) {
      collectPlacedIds(item.children, target);
    } else {
      target.push(item.nodeId);
    }
  }
};

const compositeIntersects = (
  composite: RenderComposite,
  cullBounds: Bounds,
  getBounds: (nodeId: string) => Bounds | null,
  pinnedAncestors: ReadonlySet<string>
): boolean => {
  if (pinnedAncestors.has(composite.nodeId)) {
    return true;
  }

  const stack: RenderItem[] = [...composite.children];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      continue;
    }

    if (pinnedAncestors.has(item.nodeId)) {
      return true;
    }

    if (isContainerItem(item)) {
      for (const child of item.children) {
        stack.push(child);
      }
      continue;
    }

    const bounds = getBounds(item.nodeId);
    if (!bounds || boundsIntersect(bounds, cullBounds)) {
      return true;
    }
  }

  return false;
};

export const cullRenderTree = (
  editor: Editor,
  tree: RenderTree,
  cullBounds: Bounds | null,
  pinnedNodeIds: ReadonlySet<string> = EMPTY_PINNED,
  previousCulled?: RenderTree | null
): RenderTree => {
  if (!cullBounds) {
    return tree;
  }

  const spatialIndex = getSpatialIndex(editor);
  const getBounds = (nodeId: string) =>
    spatialIndex.getBounds(nodeId) ?? editor.nodes.getWorldBounds(nodeId);
  const { pinnedAncestors, pinnedSubtreeRoots } = collectPinnedSets(
    editor,
    pinnedNodeIds
  );
  const placedNodeIds: string[] = [];

  const cullLayer = (
    layer: RenderLayer,
    forceKeep: boolean
  ): RenderLayer | null => {
    const isPinnedSubtree = forceKeep || pinnedSubtreeRoots.has(layer.nodeId);
    const hasPinnedDescendant = pinnedAncestors.has(layer.nodeId);

    if (
      !isPinnedSubtree &&
      !hasPinnedDescendant &&
      layer.clip &&
      !boundsIntersect(layer.clip, cullBounds)
    ) {
      return null;
    }

    if (layer.effects) {
      const effectBounds = layer.effects.ink ?? getBounds(layer.nodeId);
      if (
        !isPinnedSubtree &&
        !hasPinnedDescendant &&
        effectBounds &&
        !boundsIntersect(effectBounds, cullBounds)
      ) {
        return null;
      }

      collectPlacedIds(layer.children, placedNodeIds);
      return layer;
    }

    if (isPinnedSubtree) {
      collectPlacedIds(layer.children, placedNodeIds);
      return layer;
    }

    const culledChildren = cullItems(layer.children, false);
    if (culledChildren.length === 0 && !hasPinnedDescendant) {
      return null;
    }

    if (culledChildren === layer.children) {
      return layer;
    }

    return {
      ...layer,
      children: culledChildren,
    };
  };

  const cullItems = (items: RenderItem[], forceKeep: boolean): RenderItem[] => {
    let changed = false;
    const kept: RenderItem[] = [];

    for (const item of items) {
      if (item.kind === "layer") {
        const nextLayer = cullLayer(item, forceKeep);
        if (nextLayer) {
          kept.push(nextLayer);
          if (nextLayer !== item) {
            changed = true;
          }
        } else {
          changed = true;
        }
        continue;
      }

      if (item.kind === "composite") {
        if (
          forceKeep ||
          compositeIntersects(item, cullBounds, getBounds, pinnedAncestors)
        ) {
          collectPlacedIds(item.children, placedNodeIds);
          kept.push(item);
        } else {
          changed = true;
        }
        continue;
      }

      const bounds = getBounds(item.nodeId);
      if (
        forceKeep ||
        pinnedAncestors.has(item.nodeId) ||
        !bounds ||
        boundsIntersect(bounds, cullBounds)
      ) {
        placedNodeIds.push(item.nodeId);
        kept.push(item);
      } else {
        changed = true;
      }
    }

    return changed ? kept : items;
  };

  const items = cullItems(tree.items, false);
  const nextTree: RenderTree =
    items === tree.items && placedNodeIds.length === tree.placedNodeIds.length
      ? tree
      : { items, placedNodeIds };

  return previousCulled ? shareRenderTree(previousCulled, nextTree) : nextTree;
};
