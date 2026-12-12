import type { NodeDocument } from "@punchpress/punch-schema";
import { getNodeParentId } from "../nodes/node-tree";

const getGeneratedLayerLabelKey = (node: NodeDocument | null | undefined) => {
  if (!node) {
    return null;
  }

  const parentId = getNodeParentId(node);

  return node.type === "shape"
    ? `${parentId}:shape:${node.shape}`
    : `${parentId}:${node.type}`;
};

export class NodeLabelIndex {
  private readonly indexById = new Map<string, number>();
  private readonly keyById = new Map<string, string>();
  private readonly nextIndexByKey = new Map<string, number>();

  sync(nodes: readonly NodeDocument[]) {
    for (const node of nodes) {
      const key = getGeneratedLayerLabelKey(node);

      if (!key || this.keyById.get(node.id) === key) {
        continue;
      }

      const nextIndex = (this.nextIndexByKey.get(key) || 0) + 1;
      this.keyById.set(node.id, key);
      this.indexById.set(node.id, nextIndex);
      this.nextIndexByKey.set(key, nextIndex);
    }
  }

  reset() {
    this.indexById.clear();
    this.keyById.clear();
    this.nextIndexByKey.clear();
  }

  inherit(
    replacements: readonly { fromNodeId: string; toNode: NodeDocument }[]
  ) {
    for (const { fromNodeId, toNode } of replacements) {
      const key = getGeneratedLayerLabelKey(toNode);
      const index = this.indexById.get(fromNodeId);

      if (!(key && index) || this.keyById.get(fromNodeId) !== key) {
        continue;
      }

      this.keyById.set(toNode.id, key);
      this.indexById.set(toNode.id, index);
    }
  }

  getIndex(nodeId: string) {
    return this.indexById.get(nodeId) || 1;
  }
}
