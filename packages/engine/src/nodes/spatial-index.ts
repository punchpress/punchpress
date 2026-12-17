import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Bounds, Point } from "./primitives/geometry-types";

const CELL_SIZE = 512;
const MAX_CELLS_PER_ENTRY = 16;

interface SpatialEntry {
  bounds: Bounds;
  nodeId: string;
  type: NodeDocument["type"];
}

export interface SpatialIndex {
  getBounds(nodeId: string): Bounds | null;
  queryArtboardIds(rect: Bounds): string[];
  queryBounds(rect: Bounds): Set<string>;
  queryPoint(point: Point, padding?: number): Set<string>;
}

interface SpatialIndexCache {
  fontRevision: number;
  index: SpatialIndex;
  nodes: readonly NodeDocument[];
}

const cacheByEditor = new WeakMap<object, SpatialIndexCache>();

export const boundsIntersect = (a: Bounds, b: Bounds): boolean => {
  return (
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
  );
};

const isFiniteBounds = (
  bounds: Bounds | null | undefined
): bounds is Bounds => {
  return Boolean(
    bounds &&
    Number.isFinite(bounds.minX) &&
    Number.isFinite(bounds.minY) &&
    Number.isFinite(bounds.maxX) &&
    Number.isFinite(bounds.maxY)
  );
};

const cellKey = (cx: number, cy: number): number => {
  return (cx + 32_768) * 65_536 + (cy + 32_768);
};

const toCellIndex = (value: number): number => {
  return Math.floor(value / CELL_SIZE);
};

const buildSpatialIndex = (editor: Editor): SpatialIndex => {
  const cells = new Map<number, SpatialEntry[]>();
  const overflow: SpatialEntry[] = [];
  const artboards: SpatialEntry[] = [];
  const boundsById = new Map<string, Bounds>();

  for (const node of editor.nodes.all) {
    if (!editor.nodes.isEffectivelyVisible(node.id)) {
      continue;
    }

    const bounds = editor.nodes.getWorldBounds(node.id);
    if (!isFiniteBounds(bounds)) {
      continue;
    }

    boundsById.set(node.id, bounds);

    const entry: SpatialEntry = {
      bounds,
      nodeId: node.id,
      type: node.type,
    };

    if (node.type === "artboard") {
      artboards.push(entry);
    }

    const minCx = toCellIndex(bounds.minX);
    const maxCx = toCellIndex(bounds.maxX);
    const minCy = toCellIndex(bounds.minY);
    const maxCy = toCellIndex(bounds.maxY);
    const span = (maxCx - minCx + 1) * (maxCy - minCy + 1);

    if (span > MAX_CELLS_PER_ENTRY || span <= 0) {
      overflow.push(entry);
      continue;
    }

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const key = cellKey(cx, cy);
        const bucket = cells.get(key);
        if (bucket) {
          bucket.push(entry);
        } else {
          cells.set(key, [entry]);
        }
      }
    }
  }

  const queryBounds = (rect: Bounds): Set<string> => {
    const result = new Set<string>();
    const minCx = toCellIndex(rect.minX);
    const maxCx = toCellIndex(rect.maxX);
    const minCy = toCellIndex(rect.minY);
    const maxCy = toCellIndex(rect.maxY);

    for (const entry of overflow) {
      if (boundsIntersect(entry.bounds, rect)) {
        result.add(entry.nodeId);
      }
    }

    const span = (maxCx - minCx + 1) * (maxCy - minCy + 1);
    if (span > cells.size && cells.size > 0) {
      for (const bucket of cells.values()) {
        for (const entry of bucket) {
          if (boundsIntersect(entry.bounds, rect)) {
            result.add(entry.nodeId);
          }
        }
      }
      return result;
    }

    for (let cx = minCx; cx <= maxCx; cx += 1) {
      for (let cy = minCy; cy <= maxCy; cy += 1) {
        const bucket = cells.get(cellKey(cx, cy));
        if (!bucket) {
          continue;
        }
        for (const entry of bucket) {
          if (boundsIntersect(entry.bounds, rect)) {
            result.add(entry.nodeId);
          }
        }
      }
    }

    return result;
  };

  return {
    getBounds(nodeId) {
      return boundsById.get(nodeId) ?? null;
    },

    queryArtboardIds(rect) {
      const visible: string[] = [];
      for (const entry of artboards) {
        if (boundsIntersect(entry.bounds, rect)) {
          visible.push(entry.nodeId);
        }
      }
      return visible;
    },

    queryBounds,

    queryPoint(point, padding = 0) {
      return queryBounds({
        height: padding * 2,
        maxX: point.x + padding,
        maxY: point.y + padding,
        minX: point.x - padding,
        minY: point.y - padding,
        width: padding * 2,
      });
    },
  };
};

export const getSpatialIndex = (editor: Editor): SpatialIndex => {
  const state = editor.getState();
  const fontRevision = state.fontRevision ?? 0;
  const cached = cacheByEditor.get(editor);

  if (
    cached &&
    cached.nodes === state.nodes &&
    cached.fontRevision === fontRevision
  ) {
    return cached.index;
  }

  const index = buildSpatialIndex(editor);
  cacheByEditor.set(editor, { fontRevision, index, nodes: state.nodes });
  return index;
};
