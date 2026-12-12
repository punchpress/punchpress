import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  getNodeParentId,
  hasEditableVectorContours,
  isArtboardNode,
  isContainerNode,
  isContentContainerNode,
} from "../nodes/node-tree";
import { NodeLabelIndex } from "./node-label-index";
import { NodeRevisionIndex } from "./node-revision-index";

export interface LayerMeta {
  isBackmost: boolean;
  isFrontmost: boolean;
  siblingIndex: number;
}

export class NodeTreeManager {
  childIdsByParent = new Map<string, string[]>();
  layerMetaById = new Map<string, LayerMeta>();
  nodes: readonly NodeDocument[] | null = null;
  nodesById = new Map<string, NodeDocument>();
  revisions = new NodeRevisionIndex();
  private readonly labels = new NodeLabelIndex();

  sync(nodes: readonly NodeDocument[]) {
    if (this.nodes === nodes) {
      return;
    }

    this.labels.sync(nodes);

    const childIdsByParent = new Map<string, string[]>();
    const nodesById = new Map<string, NodeDocument>();

    for (const node of nodes) {
      nodesById.set(node.id, node);

      const parentId = getNodeParentId(node);
      const childIds = childIdsByParent.get(parentId) || [];
      childIds.push(node.id);
      childIdsByParent.set(parentId, childIds);
    }

    const layerMetaById = new Map<string, LayerMeta>();

    for (const childIds of childIdsByParent.values()) {
      childIds.forEach((nodeId, siblingIndex) => {
        layerMetaById.set(nodeId, {
          isBackmost: siblingIndex === 0,
          isFrontmost: siblingIndex === childIds.length - 1,
          siblingIndex,
        });
      });
    }

    this.revisions.update({
      childIdsByParent,
      nodesById,
      previousChildIdsByParent: this.childIdsByParent,
      previousNodesById: this.nodesById,
    });
    this.childIdsByParent = childIdsByParent;
    this.layerMetaById = layerMetaById;
    this.nodes = nodes;
    this.nodesById = nodesById;
  }

  getNode(
    nodes: readonly NodeDocument[],
    nodeId: string | null | undefined
  ): NodeDocument | null {
    if (!nodeId) {
      return null;
    }

    this.sync(nodes);

    return this.nodesById.get(nodeId) || null;
  }

  getChildNodeIds(
    nodes: readonly NodeDocument[],
    parentId = ROOT_PARENT_ID
  ): string[] {
    this.sync(nodes);

    return this.childIdsByParent.get(parentId) || [];
  }

  getDescendantLeafNodeIds(nodes: readonly NodeDocument[], nodeId: string) {
    this.sync(nodes);

    const descendantLeafNodeIds: string[] = [];

    const visit = (parentId: string) => {
      for (const childNodeId of this.childIdsByParent.get(parentId) || []) {
        const childNode = this.nodesById.get(childNodeId);

        if (!childNode) {
          continue;
        }

        if (isContainerNode(childNode)) {
          visit(childNodeId);
          continue;
        }

        descendantLeafNodeIds.push(childNodeId);
      }
    };

    visit(nodeId);

    return descendantLeafNodeIds;
  }

  isDescendantOf(
    nodes: readonly NodeDocument[],
    nodeId: string | null | undefined,
    ancestorId: string | null | undefined
  ) {
    if (!(nodeId && ancestorId) || nodeId === ancestorId) {
      return nodeId === ancestorId;
    }

    this.sync(nodes);

    let currentNode = this.nodesById.get(nodeId);

    while (currentNode && getNodeParentId(currentNode) !== ROOT_PARENT_ID) {
      const parentNode = this.nodesById.get(getNodeParentId(currentNode));

      if (!parentNode) {
        return false;
      }

      if (parentNode.id === ancestorId) {
        return true;
      }

      currentNode = parentNode;
    }

    return false;
  }

  // Content containers expand to their descendant leaves; vectors with
  // editable contours of their own stay themselves.
  getEffectiveSelectionNodeIds(
    nodes: readonly NodeDocument[],
    nodeIds: readonly string[]
  ) {
    this.sync(nodes);

    const effectiveNodeIds: string[] = [];

    for (const nodeId of nodeIds) {
      const node = this.nodesById.get(nodeId);

      if (!node) {
        continue;
      }

      if (isContentContainerNode(node) && !hasEditableVectorContours(node)) {
        effectiveNodeIds.push(...this.getDescendantLeafNodeIds(nodes, nodeId));
        continue;
      }

      effectiveNodeIds.push(nodeId);
    }

    return [...new Set(effectiveNodeIds)];
  }

  // Inside a focused group, its descendants are their own targets and
  // outside nodes resolve to their root ancestor. Otherwise a click targets
  // the top-level ancestor, stopping beneath an artboard.
  getSelectionTargetNodeId(
    nodes: readonly NodeDocument[],
    nodeId: string | null | undefined,
    focusedGroupId: string | null | undefined
  ) {
    if (!nodeId) {
      return null;
    }

    this.sync(nodes);

    const targetNode = this.nodesById.get(nodeId);

    if (!targetNode) {
      return null;
    }

    if (focusedGroupId) {
      return nodeId === focusedGroupId ||
        this.isDescendantOf(nodes, nodeId, focusedGroupId)
        ? nodeId
        : this.getRootAncestorId(targetNode);
    }

    let currentNode = targetNode;

    while (getNodeParentId(currentNode) !== ROOT_PARENT_ID) {
      const parentNode = this.nodesById.get(getNodeParentId(currentNode));

      if (!parentNode) {
        break;
      }

      if (isArtboardNode(parentNode)) {
        return currentNode.id;
      }

      currentNode = parentNode;
    }

    return currentNode.id;
  }

  getArtRevision(nodes: readonly NodeDocument[], nodeId: string) {
    this.sync(nodes);

    return this.revisions.getArtRevision(this.nodesById, nodeId);
  }

  getLayerMeta(
    nodes: readonly NodeDocument[],
    nodeId: string
  ): LayerMeta | null {
    this.sync(nodes);

    return this.layerMetaById.get(nodeId) || null;
  }

  getRootAncestorId(node: NodeDocument) {
    let currentNode = node;

    while (getNodeParentId(currentNode) !== ROOT_PARENT_ID) {
      const parentNode = this.nodesById.get(getNodeParentId(currentNode));

      if (!parentNode) {
        break;
      }

      currentNode = parentNode;
    }

    return currentNode.id;
  }

  resetGeneratedLayerLabels() {
    this.labels.reset();
  }

  // Replacement nodes (such as boolean results) keep the generated label of the
  // node they replace when both share a label family under the same parent.
  inheritGeneratedLayerLabels(
    nodes: readonly NodeDocument[],
    replacements: readonly { fromNodeId: string; toNode: NodeDocument }[]
  ) {
    this.sync(nodes);
    this.labels.inherit(replacements);
  }

  getGeneratedLayerLabelIndex(nodes: readonly NodeDocument[], nodeId: string) {
    this.sync(nodes);
    return this.labels.getIndex(nodeId);
  }
}
