import type { RasterPoint } from "../raster/contracts";
import type { EdgeMap } from "./edge-map";

export type LiveWireOptions = {
  /** Edge strength below this (0..1) counts as no edge. */
  contrast: number;
  /** Search radius in plane px. */
  width: number;
};

/** Keeps flat regions crossable so the wire still prefers short paths. */
const FLAT_COST = 0.05;
const NEIGHBORS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const;

/**
 * Intelligent scissors: the cheapest 8-connected pixel path from `from` to
 * `to`, where strong edges are cheap. The search stays inside a corridor of
 * `width` px around the straight segment, so cost grows with segment length,
 * not plane size. Returns pixel centers after `from`, ending at `to`.
 */
export const traceLiveWire = (
  edges: EdgeMap,
  from: RasterPoint,
  to: RasterPoint,
  options: LiveWireOptions
): RasterPoint[] => {
  const start = toPixel(edges, from);
  const end = toPixel(edges, to);
  const band = createCorridor(edges, start, end, Math.max(1, options.width));
  const cost = new Float64Array(band.size).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(band.size).fill(-1);
  const startIndex = band.indexOf(start.x, start.y);
  const endIndex = band.indexOf(end.x, end.y);
  const heap = new MinHeap();

  cost[startIndex] = 0;
  heap.push(startIndex, 0);

  while (heap.size > 0) {
    const [index, indexCost] = heap.pop();

    if (index === endIndex) {
      break;
    }

    if (indexCost > cost[index]) {
      continue;
    }

    const { x, y } = band.pointOf(index);

    for (const [dx, dy] of NEIGHBORS) {
      const nx = x + dx;
      const ny = y + dy;
      const next = band.indexOf(nx, ny);

      if (next < 0) {
        continue;
      }

      const step =
        (dx !== 0 && dy !== 0 ? Math.SQRT2 : 1) *
        getPixelCost(edges, nx, ny, options.contrast);
      const nextCost = indexCost + step;

      if (nextCost < cost[next]) {
        cost[next] = nextCost;
        previous[next] = index;
        heap.push(next, nextCost);
      }
    }
  }

  const path: RasterPoint[] = [];

  for (let index = endIndex; index !== startIndex && index >= 0; ) {
    const { x, y } = band.pointOf(index);

    path.push({ x: x + 0.5, y: y + 0.5 });
    index = previous[index];
  }

  return path.reverse();
};

/** The strongest edge pixel center within `width` px, or `point` if none. */
export const snapToEdge = (
  edges: EdgeMap,
  point: RasterPoint,
  options: LiveWireOptions
): RasterPoint => {
  const center = toPixel(edges, point);
  const radius = Math.max(0, Math.round(options.width));
  let best: RasterPoint | null = null;
  let bestStrength = Math.max(options.contrast, Number.EPSILON);
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const distance = dx * dx + dy * dy;

      if (distance > radius * radius) {
        continue;
      }

      const strength = edges.getStrength(center.x + dx, center.y + dy);

      if (
        strength > bestStrength ||
        (strength === bestStrength && best && distance < bestDistance)
      ) {
        best = { x: center.x + dx + 0.5, y: center.y + dy + 0.5 };
        bestStrength = strength;
        bestDistance = distance;
      }
    }
  }

  return best ?? point;
};

/**
 * The pixels within `radius` of the segment, packed row by row so buffers
 * scale with the corridor's area rather than the segment's bounding box.
 */
const createCorridor = (
  plane: { height: number; width: number },
  start: RasterPoint,
  end: RasterPoint,
  radius: number
) => {
  const top = Math.max(0, Math.min(start.y, end.y) - Math.ceil(radius));
  const bottom = Math.min(
    plane.height - 1,
    Math.max(start.y, end.y) + Math.ceil(radius)
  );
  const left = Math.max(0, Math.min(start.x, end.x) - Math.ceil(radius));
  const right = Math.min(
    plane.width - 1,
    Math.max(start.x, end.x) + Math.ceil(radius)
  );
  const rows = bottom - top + 1;
  const rowLeft = new Int32Array(rows);
  const rowOffset = new Int32Array(rows + 1);
  const inside = (x: number, y: number) =>
    distanceToSegment(x, y, start, end) <= radius;

  for (let row = 0; row < rows; row += 1) {
    const y = top + row;
    const nearest = findNearestColumn(left, right, (x) =>
      distanceToSegment(x, y, start, end)
    );
    let width = 0;

    if (inside(nearest, y)) {
      const first = findBoundary(left, nearest, (x) => inside(x, y));
      const last = findBoundary(right, nearest, (x) => inside(x, y));

      rowLeft[row] = first;
      width = last - first + 1;
    }

    rowOffset[row + 1] = rowOffset[row] + width;
  }

  return {
    indexOf: (x: number, y: number) => {
      const row = y - top;

      if (row < 0 || row >= rows) {
        return -1;
      }

      const column = x - rowLeft[row];

      return column >= 0 && column < rowOffset[row + 1] - rowOffset[row]
        ? rowOffset[row] + column
        : -1;
    },
    pointOf: (index: number) => {
      let low = 0;
      let high = rows - 1;

      while (low < high) {
        const middle = (low + high + 1) >> 1;

        if (rowOffset[middle] <= index) {
          low = middle;
        } else {
          high = middle - 1;
        }
      }

      return { x: rowLeft[low] + index - rowOffset[low], y: top + low };
    },
    size: rowOffset[rows],
  };
};

/** The integer column in [left, right] that minimizes a convex function. */
const findNearestColumn = (
  left: number,
  right: number,
  distance: (x: number) => number
) => {
  let low = left;
  let high = right;

  while (low < high) {
    const middle = (low + high) >> 1;

    if (distance(middle) <= distance(middle + 1)) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }

  return low;
};

/** The farthest column from `inner` toward `outer` still inside the band. */
const findBoundary = (
  outer: number,
  inner: number,
  inside: (x: number) => boolean
) => {
  let low = inner;
  let high = outer;
  const direction = Math.sign(outer - inner);

  while (low !== high) {
    const middle =
      direction > 0
        ? Math.ceil((low + high) / 2)
        : Math.floor((low + high) / 2);

    if (inside(middle)) {
      low = middle;
    } else {
      high = middle - direction;
    }
  }

  return low;
};

const getPixelCost = (
  edges: EdgeMap,
  x: number,
  y: number,
  contrast: number
) => {
  const strength = edges.getStrength(x, y);

  return (strength < contrast ? 1 : 1 - strength) + FLAT_COST;
};

const toPixel = (edges: EdgeMap, point: RasterPoint) => ({
  x: Math.min(edges.width - 1, Math.max(0, Math.floor(point.x))),
  y: Math.min(edges.height - 1, Math.max(0, Math.floor(point.y))),
});

const distanceToSegment = (
  x: number,
  y: number,
  a: RasterPoint,
  b: RasterPoint
) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared)
        );

  return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
};

/** Binary min-heap of (index, cost) pairs. */
class MinHeap {
  private costs: number[] = [];
  private indices: number[] = [];

  get size() {
    return this.indices.length;
  }

  push(index: number, cost: number) {
    this.indices.push(index);
    this.costs.push(cost);
    this.up(this.indices.length - 1);
  }

  pop(): [number, number] {
    const top: [number, number] = [this.indices[0], this.costs[0]];
    const lastIndex = this.indices.pop() as number;
    const lastCost = this.costs.pop() as number;

    if (this.indices.length > 0) {
      this.indices[0] = lastIndex;
      this.costs[0] = lastCost;
      this.down(0);
    }

    return top;
  }

  private up(position: number) {
    let child = position;

    while (child > 0) {
      const parent = (child - 1) >> 1;

      if (this.costs[parent] <= this.costs[child]) {
        return;
      }

      this.swap(parent, child);
      child = parent;
    }
  }

  private down(position: number) {
    let parent = position;

    for (;;) {
      const left = parent * 2 + 1;
      const right = left + 1;
      let smallest = parent;

      if (left < this.size && this.costs[left] < this.costs[smallest]) {
        smallest = left;
      }

      if (right < this.size && this.costs[right] < this.costs[smallest]) {
        smallest = right;
      }

      if (smallest === parent) {
        return;
      }

      this.swap(parent, smallest);
      parent = smallest;
    }
  }

  private swap(a: number, b: number) {
    [this.indices[a], this.indices[b]] = [this.indices[b], this.indices[a]];
    [this.costs[a], this.costs[b]] = [this.costs[b], this.costs[a]];
  }
}
