import {
  type ArtboardNodeDocument,
  type NodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";

export const bucketNodesByTopLevelRoot = (nodes: readonly NodeDocument[]) => {
  const nodeById = new Map<string, NodeDocument>();
  for (const node of nodes) {
    nodeById.set(node.id, node);
  }

  const rootByNodeId = new Map<string, string | null>();
  const resolveRootId = (nodeId: string): string | null => {
    const cached = rootByNodeId.get(nodeId);
    if (cached !== undefined) {
      return cached;
    }

    const trail: string[] = [];
    let current = nodeById.get(nodeId);
    let resolved: string | null = null;

    while (current) {
      const existing = rootByNodeId.get(current.id);
      if (existing !== undefined) {
        resolved = existing;
        break;
      }

      trail.push(current.id);
      if (current.parentId === ROOT_PARENT_ID) {
        resolved = current.id;
        break;
      }

      const next = nodeById.get(current.parentId);
      if (!next || trail.includes(next.id)) {
        resolved = null;
        break;
      }
      current = next;
    }

    for (const visitedId of trail) {
      rootByNodeId.set(visitedId, resolved);
    }

    return resolved;
  };

  const nodesByRootId = new Map<string, NodeDocument[]>();
  const artboards: ArtboardNodeDocument[] = [];
  const looseRootNodes: NodeDocument[] = [];

  for (const node of nodes) {
    if (node.parentId === ROOT_PARENT_ID) {
      if (node.type === "artboard") {
        artboards.push(node);
      } else {
        looseRootNodes.push(node);
      }
    }

    const rootId = resolveRootId(node.id);
    if (!rootId) {
      continue;
    }

    const bucket = nodesByRootId.get(rootId);
    if (bucket) {
      bucket.push(node);
    } else {
      nodesByRootId.set(rootId, [node]);
    }
  }

  return { artboards, looseRootNodes, nodesByRootId };
};
