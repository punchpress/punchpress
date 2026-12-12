import type { NodeDocument } from "@punchpress/punch-schema";
import { getNodeParentId } from "../node-tree";

export class NodeRevisionIndex {
  nodeRevisionById = new Map<string, number>();
  revision = 0;
  subtreeRevisionById = new Map<string, number>();

  update({
    childIdsByParent,
    nodesById,
    previousChildIdsByParent,
    previousNodesById,
  }: {
    childIdsByParent: Map<string, string[]>;
    nodesById: Map<string, NodeDocument>;
    previousChildIdsByParent: Map<string, string[]>;
    previousNodesById: Map<string, NodeDocument>;
  }) {
    const changedIds: string[] = [];

    for (const [nodeId, node] of nodesById) {
      if (previousNodesById.get(nodeId) !== node) {
        changedIds.push(nodeId);
      }
    }

    for (const [parentId, childIds] of childIdsByParent) {
      if (!haveSameIds(previousChildIdsByParent.get(parentId), childIds)) {
        changedIds.push(parentId);
      }
    }

    for (const [parentId, childIds] of previousChildIdsByParent) {
      if (!childIdsByParent.has(parentId)) {
        changedIds.push(parentId);
      }

      for (const childId of childIds) {
        if (!nodesById.has(childId)) {
          this.nodeRevisionById.delete(childId);
          this.subtreeRevisionById.delete(childId);
        }
      }
    }

    if (changedIds.length === 0) {
      return;
    }

    const revision = ++this.revision;

    for (const nodeId of changedIds) {
      if (!nodesById.has(nodeId)) {
        continue;
      }

      if (previousNodesById.get(nodeId) !== nodesById.get(nodeId)) {
        this.nodeRevisionById.set(nodeId, revision);
      }

      this.bumpSubtree(nodesById, nodeId, revision);
    }
  }

  getArtRevision(nodesById: Map<string, NodeDocument>, nodeId: string) {
    let revision = this.subtreeRevisionById.get(nodeId) ?? 0;
    let node = nodesById.get(nodeId);

    while (node) {
      const parentId = getNodeParentId(node);
      revision = Math.max(revision, this.nodeRevisionById.get(parentId) ?? 0);
      node = nodesById.get(parentId);
    }

    return revision;
  }

  private bumpSubtree(
    nodesById: Map<string, NodeDocument>,
    nodeId: string,
    revision: number
  ) {
    let currentId: string | null = nodeId;

    while (
      currentId &&
      nodesById.has(currentId) &&
      this.subtreeRevisionById.get(currentId) !== revision
    ) {
      this.subtreeRevisionById.set(currentId, revision);
      const current = nodesById.get(currentId);
      currentId = current ? getNodeParentId(current) : null;
    }
  }
}

const haveSameIds = (previousIds: string[] | undefined, ids: string[]) => {
  if (previousIds?.length !== ids.length) {
    return false;
  }

  return ids.every((id, index) => previousIds[index] === id);
};
