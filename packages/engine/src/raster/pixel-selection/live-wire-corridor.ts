import type { RasterPoint } from "../contracts";

export const createCorridor = (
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

export class MinHeap {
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
