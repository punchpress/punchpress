import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { getIndicesBetween } from "@punchpress/store";

interface SiblingNode {
  id: string;
  parentId: string;
}

interface IndexedRecord {
  index: string;
  parentId: string;
}

// Turns array order into per-parent fractional indices with minimum churn:
// the longest run of siblings whose stored indices already ascend keeps them,
// and only the rest get new keys between their kept neighbors.
export const assignNodeIndices = (
  nodes: readonly SiblingNode[],
  getRecord: (id: string) => IndexedRecord | undefined
) => {
  const siblingsByParent = new Map<string, SiblingNode[]>();

  for (const node of nodes) {
    const parentId = node.parentId || ROOT_PARENT_ID;
    const siblings = siblingsByParent.get(parentId);

    if (siblings) {
      siblings.push(node);
    } else {
      siblingsByParent.set(parentId, [node]);
    }
  }

  const indexById = new Map<string, string>();

  for (const [parentId, siblings] of siblingsByParent) {
    const existing = siblings.map((node) => {
      const record = getRecord(node.id);
      return record && record.parentId === parentId ? record.index : null;
    });
    const kept = getLongestAscendingRun(existing);
    let start = 0;

    while (start < siblings.length) {
      if (kept.has(start)) {
        indexById.set(siblings[start].id, existing[start] as string);
        start += 1;
        continue;
      }

      let end = start;

      while (end < siblings.length && !kept.has(end)) {
        end += 1;
      }

      const below = start > 0 ? indexById.get(siblings[start - 1].id) : null;
      const above = end < siblings.length ? existing[end] : null;
      const keys = getIndicesBetween(below, above, end - start);

      for (let offset = 0; offset < keys.length; offset += 1) {
        indexById.set(siblings[start + offset].id, keys[offset]);
      }

      start = end;
    }
  }

  return indexById;
};

// Positions of a longest strictly ascending subsequence of non-null keys
// (patience sorting, O(n log n)). Scans right to left so ties keep earlier
// siblings: swapping two layers rewrites the one that moved later.
const getLongestAscendingRun = (keys: readonly (string | null)[]) => {
  const tails: number[] = [];
  const next = new Array<number>(keys.length).fill(-1);

  for (let position = keys.length - 1; position >= 0; position -= 1) {
    const key = keys[position];

    if (key === null) {
      continue;
    }

    let low = 0;
    let high = tails.length;

    while (low < high) {
      const middle = (low + high) >> 1;

      if ((keys[tails[middle]] as string) > key) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }

    next[position] = low > 0 ? tails[low - 1] : -1;
    tails[low] = position;
  }

  const kept = new Set<number>();
  let cursor = tails.length > 0 ? tails.at(-1) : -1;

  while (cursor !== undefined && cursor >= 0) {
    kept.add(cursor);
    cursor = next[cursor];
  }

  return kept;
};
