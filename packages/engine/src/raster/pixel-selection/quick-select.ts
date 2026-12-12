import type { RasterPlanePixels, RasterPoint } from "../contracts";
import {
  createRegion,
  type Extent,
  growExtent,
  type PixelRegion,
  toRect,
} from "./flood";
import { getLabTiles, LAB_TILE_SIZE, type LabTiles, labOffset } from "./lab";
import {
  fitCenters,
  getModelReach,
  labDistance,
  nearestCenter,
  type WindowLab,
} from "./quick-select-model";

type QuickSelectStroke = {
  points: readonly RasterPoint[];
  radius: number;
};

type Window = { height: number; width: number; x: number; y: number };

const EDGE_STEP = 14;

export const quickSelectRegion = (
  pixels: RasterPlanePixels,
  stroke: QuickSelectStroke
): PixelRegion | null => {
  const window = getStrokeWindow(pixels, stroke);

  if (!window) {
    return null;
  }

  const region = createRegion(pixels.width, pixels.height, window);
  const lab = toWindowLab(getLabTiles(pixels), window);
  const reachable = getReachableTiles(stroke, window);
  const seeds = getBrushedPixels(stroke, window);
  const centers = fitCenters(lab, seeds);
  const reach = getModelReach(lab, seeds, centers);
  const extent: Extent = {
    maxX: -1,
    maxY: -1,
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
  };
  const queue: number[] = [];
  const here = new Float32Array(4);
  const there = new Float32Array(4);
  const add = (index: number) => {
    region.data[index] = 1;
    queue.push(index);
    const x = window.x + (index % window.width);

    growExtent(extent, x, window.y + Math.floor(index / window.width), x);
  };

  for (const index of seeds) {
    if (!region.data[index]) {
      add(index);
    }
  }

  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    const x = index % window.width;

    lab(index, here);

    for (const next of [
      x > 0 ? index - 1 : -1,
      x < window.width - 1 ? index + 1 : -1,
      index - window.width,
      index + window.width,
    ]) {
      if (
        next >= 0 &&
        next < region.data.length &&
        !region.data[next] &&
        reachable(next) &&
        labDistance(here, lab(next, there)) <= EDGE_STEP &&
        nearestCenter(there, centers) <= reach
      ) {
        add(next);
      }
    }
  }

  if (extent.maxX < 0) {
    return null;
  }

  region.bounds = toRect(extent);
  return region;
};

const getStrokeMargin = (radius: number) => radius + Math.max(64, radius * 4);

const getStrokeWindow = (
  { height, width }: RasterPlanePixels,
  { points, radius }: QuickSelectStroke
): Window | null => {
  if (points.length === 0) {
    return null;
  }

  const margin = getStrokeMargin(radius);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - margin));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - margin));
  const x1 = Math.min(width, Math.ceil(Math.max(...xs) + margin));
  const y1 = Math.min(height, Math.ceil(Math.max(...ys) + margin));

  return x1 > x0 && y1 > y0
    ? { height: y1 - y0, width: x1 - x0, x: x0, y: y0 }
    : null;
};

const toWindowLab =
  (tiles: LabTiles, window: Window): WindowLab =>
  (index, out) => {
    const x = window.x + (index % window.width);
    const y = window.y + Math.floor(index / window.width);
    const offset = labOffset(x, y);

    out.set(tiles.tile(x, y).subarray(offset, offset + 4));
    return out;
  };

const getReachableTiles = (stroke: QuickSelectStroke, window: Window) => {
  const margin = getStrokeMargin(stroke.radius);
  const left = Math.floor(window.x / LAB_TILE_SIZE);
  const top = Math.floor(window.y / LAB_TILE_SIZE);
  const columns =
    Math.floor((window.x + window.width - 1) / LAB_TILE_SIZE) - left + 1;
  const rows =
    Math.floor((window.y + window.height - 1) / LAB_TILE_SIZE) - top + 1;
  const reachable = new Uint8Array(columns * rows);
  const toTile = (value: number, origin: number, count: number) =>
    Math.min(
      count - 1,
      Math.max(0, Math.floor(value / LAB_TILE_SIZE) - origin)
    );

  forEachStrokeStep(stroke.points, LAB_TILE_SIZE / 2, ({ x, y }) => {
    const x0 = toTile(x - margin, left, columns);
    const x1 = toTile(x + margin, left, columns);

    for (
      let row = toTile(y - margin, top, rows);
      row <= toTile(y + margin, top, rows);
      row += 1
    ) {
      reachable.fill(1, row * columns + x0, row * columns + x1 + 1);
    }
  });

  return (index: number) => {
    const x = window.x + (index % window.width);
    const y = window.y + Math.floor(index / window.width);

    return (
      reachable[
        (Math.floor(y / LAB_TILE_SIZE) - top) * columns +
          Math.floor(x / LAB_TILE_SIZE) -
          left
      ] === 1
    );
  };
};

const forEachStrokeStep = (
  points: readonly RasterPoint[],
  spacing: number,
  visit: (point: RasterPoint) => void
) => {
  points.forEach((point, index) => {
    const previous = points[index - 1] ?? point;
    const steps = Math.max(
      1,
      Math.ceil(
        Math.hypot(point.x - previous.x, point.y - previous.y) / spacing
      )
    );

    for (let step = 1; step <= steps; step += 1) {
      visit({
        x: previous.x + ((point.x - previous.x) * step) / steps,
        y: previous.y + ((point.y - previous.y) * step) / steps,
      });
    }
  });
};

const getBrushedPixels = (
  { points, radius }: QuickSelectStroke,
  window: Window
) => {
  const brushed = new Set<number>();
  const r = Math.max(0.5, radius);

  forEachStrokeStep(points, r / 2, ({ x, y }) => {
    for (let py = Math.floor(y - r); py <= Math.ceil(y + r); py += 1) {
      for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px += 1) {
        const localX = px - window.x;
        const localY = py - window.y;

        if (
          localX >= 0 &&
          localY >= 0 &&
          localX < window.width &&
          localY < window.height &&
          (px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 <= r * r
        ) {
          brushed.add(localY * window.width + localX);
        }
      }
    }
  });

  return [...brushed];
};
