import { compareIndexKeys } from "@punchpress/store";
import { ROOT_PARENT_ID } from "./constants";

interface OrderedRecord {
  id: string;
  index: string;
  parentId: string;
}

// Paint order: depth-first from the root, siblings ascending by `index`
// (ties by id, like tldraw `sortByIndex`). Every group's subtree is
// contiguous. Nodes under a missing parent come last in index order.
export const getOrderedNodes = <T extends OrderedRecord>(
  nodes: Iterable<T>
): T[] => {
  const childrenByParent = new Map<string, T[]>();
  const ids = new Set<string>();

  for (const node of nodes) {
    ids.add(node.id);
    const siblings = childrenByParent.get(node.parentId);

    if (siblings) {
      siblings.push(node);
    } else {
      childrenByParent.set(node.parentId, [node]);
    }
  }

  for (const siblings of childrenByParent.values()) {
    siblings.sort(compareSiblings);
  }

  const ordered: T[] = [];
  const visit = (parentId: string) => {
    for (const child of childrenByParent.get(parentId) ?? []) {
      ordered.push(child);
      visit(child.id);
    }
  };

  visit(ROOT_PARENT_ID);

  if (ordered.length < ids.size) {
    const visited = new Set(ordered.map((node) => node.id));

    for (const [parentId, siblings] of childrenByParent) {
      if (parentId !== ROOT_PARENT_ID && !ids.has(parentId)) {
        for (const node of siblings) {
          if (!visited.has(node.id)) {
            ordered.push(node);
          }
        }
      }
    }
  }

  return ordered;
};

const compareSiblings = (a: OrderedRecord, b: OrderedRecord) => {
  return compareIndexKeys(a.index, b.index) || (a.id < b.id ? -1 : 1);
};
