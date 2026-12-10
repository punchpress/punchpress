import { compareIndexKeys } from "@punchpress/store";
import { ROOT_PARENT_ID } from "./constants";

interface OrderedRecord {
  id: string;
  index: string;
  parentId: string;
}

// Paint order: depth-first from the root, siblings ascending by `index`
// (ties by id, like tldraw `sortByIndex`). Every group's subtree is
// contiguous.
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
  const visited = new Set<string>();
  const visit = (node: T) => {
    if (visited.has(node.id)) {
      return;
    }

    visited.add(node.id);
    ordered.push(node);

    for (const child of childrenByParent.get(node.id) ?? []) {
      visit(child);
    }
  };

  for (const node of childrenByParent.get(ROOT_PARENT_ID) ?? []) {
    visit(node);
  }

  // Unreachable nodes (missing parent, parent cycle) still come back, last,
  // so validation can report them and nothing is silently dropped.
  if (visited.size < ids.size) {
    for (const siblings of childrenByParent.values()) {
      for (const node of siblings) {
        visit(node);
      }
    }
  }

  return ordered;
};

const compareSiblings = (a: OrderedRecord, b: OrderedRecord) => {
  return compareIndexKeys(a.index, b.index) || (a.id < b.id ? -1 : 1);
};
