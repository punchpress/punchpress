import {
  type NodeRecord,
  type PunchRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import {
  compareIndexKeys,
  getIndexBetween,
  getIndicesBetween,
} from "@punchpress/store";

type Records = Readonly<Record<string, PunchRecord>>;

export class AgentOpError extends Error {}

// A mutable record map the ops run against before anything reaches the
// store, so op 2 can address what op 1 created and a failing batch leaves
// the document untouched.
export class WorkingCopy {
  readonly records: Map<string, PunchRecord>;

  constructor(records: Records) {
    this.records = new Map(Object.entries(records));
  }

  node(nodeId: string): NodeRecord {
    const record = this.records.get(nodeId);

    if (record?.typeName !== "node") {
      throw new AgentOpError(`No node ${nodeId}.`);
    }

    return record;
  }

  hasNode(nodeId: string) {
    return this.records.get(nodeId)?.typeName === "node";
  }

  put(record: PunchRecord) {
    this.records.set(record.id, record);
  }

  remove(recordId: string) {
    this.records.delete(recordId);
  }

  children(parentId: string, excluding: ReadonlySet<string> = new Set()) {
    const children: NodeRecord[] = [];

    for (const record of this.records.values()) {
      if (
        record.typeName === "node" &&
        record.parentId === parentId &&
        !excluding.has(record.id)
      ) {
        children.push(record);
      }
    }

    return children.sort((a, b) => compareIndexKeys(a.index, b.index));
  }

  // Index key for slot `position` (0 = bottom) among a parent's children;
  // omitted means on top.
  indexAt(
    parentId: string,
    position?: number,
    excluding?: ReadonlySet<string>
  ) {
    const siblings = this.children(parentId, excluding);
    const slot = Math.min(position ?? siblings.length, siblings.length);
    return getIndexBetween(
      siblings[slot - 1]?.index ?? null,
      siblings[slot]?.index ?? null
    );
  }

  // `count` ascending keys for consecutive slots starting at `position`.
  indicesAt(
    parentId: string,
    position: number | undefined,
    count: number,
    excluding: ReadonlySet<string>
  ) {
    const siblings = this.children(parentId, excluding);
    const slot = Math.min(position ?? siblings.length, siblings.length);
    return getIndicesBetween(
      siblings[slot - 1]?.index ?? null,
      siblings[slot]?.index ?? null,
      count
    );
  }

  // Nearest artboard at or above the node: the frame its coordinates are
  // local to. Null for loose nodes on the pasteboard.
  frameOf(nodeId: string): NodeRecord | null {
    let current = this.records.get(nodeId) as NodeRecord | undefined;

    while (current?.typeName === "node") {
      if (current.type === "artboard") {
        return current;
      }

      current = this.records.get(current.parentId) as NodeRecord | undefined;
    }

    return null;
  }

  frameOrigin(parentId: string) {
    if (parentId === ROOT_PARENT_ID) {
      return { x: 0, y: 0 };
    }

    const frame = this.frameOf(parentId);
    return frame && "transform" in frame
      ? { x: frame.transform.x, y: frame.transform.y }
      : { x: 0, y: 0 };
  }

  isAncestor(ancestorId: string, nodeId: string) {
    let current = this.records.get(nodeId) as NodeRecord | undefined;

    while (current?.typeName === "node") {
      if (current.parentId === ancestorId) {
        return true;
      }

      current = this.records.get(current.parentId) as NodeRecord | undefined;
    }

    return false;
  }

  descendants(nodeId: string): string[] {
    return this.children(nodeId).flatMap((child) => [
      child.id,
      ...this.descendants(child.id),
    ]);
  }

  // The store deletes groups and vectors left with no children.
  pruneEmptyContainers(parentId: string) {
    let current = this.records.get(parentId) as NodeRecord | undefined;

    while (
      current?.typeName === "node" &&
      (current.type === "group" || current.type === "vector") &&
      this.children(current.id).length === 0
    ) {
      this.records.delete(current.id);
      current = this.records.get(current.parentId) as NodeRecord | undefined;
    }
  }
}
