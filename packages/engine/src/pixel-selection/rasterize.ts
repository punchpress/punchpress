import type { RasterPoint, RasterRect } from "../raster/contracts";
import { createMask, type SelectionMask, trimMask } from "./mask";

type PlaneSize = { height: number; width: number };

type Edge = {
  dxdy: number;
  winding: number;
  x0: number;
  y0: number;
  y1: number;
};

const AA_SAMPLES = 4;

/**
 * Rasterizes a closed polygon (nonzero winding) into a mask clipped to the
 * plane. Anti-aliasing samples 4 sub-scanlines per row with exact
 * horizontal span coverage; without it a pixel is in when its center is.
 */
export const rasterizePolygon = (
  plane: PlaneSize,
  points: readonly RasterPoint[],
  antiAlias = true
): SelectionMask | null => {
  const rect = getClippedBounds(plane, points);

  if (!rect || points.length < 3) {
    return null;
  }

  const mask = createMask(plane.width, plane.height, rect);
  const edges = getSortedEdges(points);
  const samples = antiAlias ? AA_SAMPLES : 1;
  const weight = 1 / samples;
  const partial = new Float32Array(rect.width + 1);
  const runs = new Float32Array(rect.width + 1);
  const crossings: { winding: number; x: number }[] = [];
  let active: Edge[] = [];
  let nextEdge = 0;

  for (let row = 0; row < rect.height; row += 1) {
    const y = rect.y + row;

    for (let sample = 0; sample < samples; sample += 1) {
      const sampleY = y + (sample + 0.5) / samples;

      while (nextEdge < edges.length && edges[nextEdge].y0 <= sampleY) {
        active.push(edges[nextEdge]);
        nextEdge += 1;
      }

      active = active.filter((edge) => edge.y1 > sampleY);
      crossings.length = 0;

      for (const edge of active) {
        if (edge.y0 <= sampleY) {
          crossings.push({
            winding: edge.winding,
            x: edge.x0 + (sampleY - edge.y0) * edge.dxdy,
          });
        }
      }

      crossings.sort((a, b) => a.x - b.x);
      let winding = 0;

      for (let index = 0; index < crossings.length - 1; index += 1) {
        winding += crossings[index].winding;

        if (winding !== 0) {
          const start = crossings[index].x - rect.x;
          const end = crossings[index + 1].x - rect.x;

          if (antiAlias) {
            addCoverageSpan(partial, runs, rect.width, start, end, weight);
          } else {
            addCenterSpan(runs, rect.width, start, end);
          }
        }
      }
    }

    writeRow(mask, row, partial, runs);
  }

  return trimMask(mask);
};

export const rasterizeRect = (
  plane: PlaneSize,
  rect: RasterRect,
  antiAlias = true
) =>
  rasterizePolygon(
    plane,
    [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.width, y: rect.y },
      { x: rect.x + rect.width, y: rect.y + rect.height },
      { x: rect.x, y: rect.y + rect.height },
    ],
    antiAlias
  );

export const rasterizeEllipse = (
  plane: PlaneSize,
  rect: RasterRect,
  antiAlias = true
) => rasterizePolygon(plane, getEllipsePoints(rect), antiAlias);

export const getEllipsePoints = (rect: RasterRect): RasterPoint[] => {
  const rx = rect.width / 2;
  const ry = rect.height / 2;
  const cx = rect.x + rx;
  const cy = rect.y + ry;
  const count = Math.max(16, Math.ceil(Math.PI * (rx + ry)));

  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;

    return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry };
  });
};

const getClippedBounds = (
  plane: PlaneSize,
  points: readonly RasterPoint[]
): RasterRect | null => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const x = Math.max(0, Math.floor(minX));
  const y = Math.max(0, Math.floor(minY));
  const right = Math.min(plane.width, Math.ceil(maxX));
  const bottom = Math.min(plane.height, Math.ceil(maxY));

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};

const getSortedEdges = (points: readonly RasterPoint[]) => {
  const edges: Edge[] = [];

  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];

    if (a.y === b.y) {
      continue;
    }

    const [top, bottom] = a.y < b.y ? [a, b] : [b, a];

    edges.push({
      dxdy: (bottom.x - top.x) / (bottom.y - top.y),
      winding: a.y < b.y ? 1 : -1,
      x0: top.x,
      y0: top.y,
      y1: bottom.y,
    });
  }

  return edges.sort((a, b) => a.y0 - b.y0);
};

// `runs` is a difference array of whole-pixel coverage; `partial` holds the
// fractional ends, so a long span costs O(1).
const addCoverageSpan = (
  partial: Float32Array,
  runs: Float32Array,
  width: number,
  start: number,
  end: number,
  weight: number
) => {
  const left = Math.max(0, start);
  const right = Math.min(width, end);

  if (right <= left) {
    return;
  }

  const leftPixel = Math.floor(left);
  const rightPixel = Math.floor(right);

  if (leftPixel === rightPixel) {
    partial[leftPixel] += (right - left) * weight;
    return;
  }

  partial[leftPixel] += (leftPixel + 1 - left) * weight;
  runs[leftPixel + 1] += weight;
  runs[rightPixel] -= weight;

  if (rightPixel < width) {
    partial[rightPixel] += (right - rightPixel) * weight;
  }
};

const addCenterSpan = (
  runs: Float32Array,
  width: number,
  start: number,
  end: number
) => {
  const first = Math.max(0, Math.ceil(start - 0.5));
  const last = Math.min(width, Math.ceil(end - 0.5));

  if (last > first) {
    runs[first] += 1;
    runs[last] -= 1;
  }
};

const writeRow = (
  mask: SelectionMask,
  row: number,
  partial: Float32Array,
  runs: Float32Array
) => {
  const { width } = mask.rect;
  const offset = row * width;
  let run = 0;

  for (let x = 0; x < width; x += 1) {
    run += runs[x];
    mask.data[offset + x] = Math.round(Math.min(1, run + partial[x]) * 255);
  }

  partial.fill(0);
  runs.fill(0);
};
