import type { Bounds, Editor, RenderItem } from "@punchpress/engine";
import { ROOT_PARENT_ID } from "@punchpress/punch-schema";

type SpatialIndex = ReturnType<Editor["nodes"]["getSpatialIndex"]>;

export const getOverviewDomRoots = (
  index: SpatialIndex,
  items: readonly RenderItem[],
  viewport: Bounds | null
) => {
  const roots = new Set<string>();
  const frames = new Set<string>();
  for (const item of items) {
    if (item.kind === "layer" && item.clip) frames.add(item.nodeId);
  }
  for (const item of items) {
    const bounds = index.getBounds(item.nodeId);
    if (bounds && viewport && !overlap(bounds, viewport)) continue;
    if (
      item.kind !== "layer" ||
      !item.clip ||
      containsComposite(item.children)
    ) {
      roots.add(item.nodeId);
    }
    if (!bounds) continue;
    for (const id of index.queryBounds(bounds)) {
      if (id === item.nodeId || !frames.has(id)) continue;
      const frame = index.getBounds(id);
      if (frame && overlap(frame, bounds)) {
        roots.add(id);
        roots.add(item.nodeId);
      }
    }
  }
  return roots;
};

export const pinOverviewRoots = (
  editor: Editor,
  pinned: Set<string>,
  roots: ReadonlySet<string>
) => {
  for (const id of pinned) {
    let node = editor.nodes.get(id);
    while (node && node.parentId !== ROOT_PARENT_ID) {
      node = editor.nodes.get(node.parentId);
    }
    if (node) pinned.add(node.id);
  }
  for (const id of roots) pinned.add(id);
};

const overlap = (a: Bounds, b: Bounds) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;

const containsComposite = (items: readonly RenderItem[]): boolean =>
  items.some(
    (item) =>
      item.kind === "composite" ||
      (item.kind === "layer" && containsComposite(item.children))
  );
