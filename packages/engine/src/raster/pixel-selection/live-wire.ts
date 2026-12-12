import type { RasterPoint } from "../contracts";
import type { EdgeMap } from "./edge-map";
import { createCorridor, MinHeap } from "./live-wire-corridor";

export type LiveWireOptions = {
  contrast: number;
  width: number;
};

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

  for (let index = endIndex; index !== startIndex && index >= 0;) {
    const { x, y } = band.pointOf(index);

    path.push({ x: x + 0.5, y: y + 0.5 });
    index = previous[index];
  }

  return path.reverse();
};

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
