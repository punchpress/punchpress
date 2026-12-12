import { type EffectDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { getNodeEffects } from "../../appearance/effects/effect-model";
import type { Editor } from "../../editor";
import { isContainerNode } from "../node-tree";
import { isCompositedNode } from "./composite-plan";

const DENSE_GROUP_LEAF_THRESHOLD = 300;
const LARGE_GROUP_AREA_THRESHOLD = 3_000_000;
const LARGE_GROUP_LEAF_THRESHOLD = 24;

export interface RenderTreeExpansionInputs {
  editingNodeId: string | null;
  focusedGroupId: string | null;
  pathEditingNodeId: string | null;
}

export const getExpandedGroupIds = (
  editor: Editor,
  inputs: RenderTreeExpansionInputs
) => {
  const expanded = new Set<string>();

  if (inputs.focusedGroupId) {
    expanded.add(inputs.focusedGroupId);
  }

  for (const nodeId of [inputs.editingNodeId, inputs.pathEditingNodeId]) {
    let current = nodeId ? editor.getNode(nodeId) : null;

    while (current) {
      if (current.type === "group") {
        expanded.add(current.id);
      }

      current =
        current.parentId && current.parentId !== ROOT_PARENT_ID
          ? editor.getNode(current.parentId)
          : null;
    }
  }

  return expanded;
};

export const isDenseGroup = (
  editor: Editor,
  leafCount: number,
  nodeId: string
) => {
  if (leafCount > DENSE_GROUP_LEAF_THRESHOLD) {
    return true;
  }

  if (leafCount <= LARGE_GROUP_LEAF_THRESHOLD) {
    return false;
  }

  const bounds = editor.getNodeWorldBounds(nodeId);

  return (
    (bounds?.width || 0) * (bounds?.height || 0) > LARGE_GROUP_AREA_THRESHOLD
  );
};

export const hasActiveEffects = (effects: readonly EffectDocument[]) =>
  effects.some((effect) => effect.enabled && effect.opacity > 0);

export const createSubtreeFacts = (editor: Editor, maskView: string | null) => {
  const leafCounts = new Map<string, number>();
  const shadowedGroups = new Map<string, boolean>();
  const composites = new Map<string, boolean>();

  const getLeafCount = (nodeId: string): number => {
    let count = leafCounts.get(nodeId);

    if (count === undefined) {
      count = 0;

      for (const childId of editor.getChildNodeIds(nodeId)) {
        count += isContainerNode(editor.getNode(childId))
          ? getLeafCount(childId)
          : 1;
      }

      leafCounts.set(nodeId, count);
    }

    return count;
  };

  const hasShadowedGroup = (nodeId: string): boolean => {
    let shadowed = shadowedGroups.get(nodeId);

    if (shadowed === undefined) {
      shadowed = Boolean(
        editor.getChildNodeIds(nodeId).some((childId: string) => {
          const child = editor.getNode(childId);

          return (
            child?.type === "group" &&
            (hasActiveEffects(getNodeEffects(child)) ||
              hasShadowedGroup(childId))
          );
        })
      );
      shadowedGroups.set(nodeId, shadowed);
    }

    return shadowed;
  };

  const hasComposite = (nodeId: string): boolean => {
    let found = composites.get(nodeId);

    if (found === undefined) {
      found = Boolean(
        editor.getChildNodeIds(nodeId).some((childId: string) => {
          const child = editor.getNode(childId);

          return (
            Boolean(
              child &&
              (("clipped" in child && child.clipped) ||
                isCompositedNode(child, maskView))
            ) ||
            (isContainerNode(child) && hasComposite(childId))
          );
        })
      );
      composites.set(nodeId, found);
    }

    return found;
  };

  return { getLeafCount, hasComposite, hasShadowedGroup };
};
