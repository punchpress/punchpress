import type { RasterPlanePixels, RasterPoint } from "../raster/contracts";
import {
  createRegion,
  type Extent,
  growExtent,
  type PixelRegion,
  toRect,
} from "./flood";
import { getLabTiles, LAB_TILE_SIZE, type LabTiles, labOffset } from "./lab";

/** A Quick Selection brush stroke in plane px. */
type QuickSelectStroke = {
  points: readonly RasterPoint[];
  radius: number;
};

type Window = { height: number; width: number; x: number; y: number };

/** Copies a window pixel's Lab into `out`, from the plane's tile cache. */
type WindowLab = (index: number, out: Float32Array) => Float32Array;

// Largest Lab step between neighbors growth may cross: an edge stops it.
const EDGE_STEP = 14;
const MAX_CENTERS = 4;
const MAX_MODEL_SAMPLES = 1024;

/**
 * Photoshop's Quick Selection, approximated: pixels under the brush seed a
 * color model (a few k-means centers in Lab plus alpha), and the region
 * grows from them to neighbors that fit the model, never across a strong
 * edge. Growth stays within a margin of the stroke path and Lab is computed
 * once per touched tile, so a drag on a huge plane stays interactive.
 */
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

/**
 * Growth may only enter Lab tiles within the margin of the stroke path, so
 * a long diagonal drag touches a band of tiles, not its bounding box.
 */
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

/** Calls `visit` along the stroke path at most `spacing` px apart. */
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

// Window indices under the brush, stamped every half radius along the path.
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

const labDistance = (a: Float32Array, b: Float32Array) => {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  const dt = a[3] - b[3];

  return Math.sqrt(dl * dl + da * da + db * db + dt * dt);
};

const nearestCenter = (color: Float32Array, centers: Float32Array) => {
  let best = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length; center += 4) {
    const dl = color[0] - centers[center];
    const da = color[1] - centers[center + 1];
    const db = color[2] - centers[center + 2];
    const dt = color[3] - centers[center + 3];

    best = Math.min(best, dl * dl + da * da + db * db + dt * dt);
  }

  return Math.sqrt(best);
};

// A few k-means centers over (a sample of) the brushed pixels.
const fitCenters = (lab: WindowLab, seeds: readonly number[]) => {
  const stride = Math.max(1, Math.floor(seeds.length / MAX_MODEL_SAMPLES));
  const samples = seeds.filter((_, index) => index % stride === 0);
  const count = Math.min(MAX_CENTERS, samples.length);
  const colors = samples.map((sample) => lab(sample, new Float32Array(4)));
  const centers = new Float32Array(count * 4);

  for (let center = 0; center < count; center += 1) {
    centers.set(
      colors[Math.floor((center * colors.length) / count)],
      center * 4
    );
  }

  for (let iteration = 0; iteration < 6; iteration += 1) {
    const sums = new Float64Array(count * 5);

    for (const color of colors) {
      const center = closestCenterIndex(color, centers);

      for (let channel = 0; channel < 4; channel += 1) {
        sums[center * 5 + channel] += color[channel];
      }

      sums[center * 5 + 4] += 1;
    }

    for (let center = 0; center < count; center += 1) {
      const members = sums[center * 5 + 4];
      if (members <= 0) {
        continue;
      }

      for (let channel = 0; channel < 4; channel += 1) {
        centers[center * 4 + channel] = sums[center * 5 + channel] / members;
      }
    }
  }

  return centers;
};

const closestCenterIndex = (color: Float32Array, centers: Float32Array) => {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length / 4; center += 1) {
    let distance = 0;

    for (let channel = 0; channel < 4; channel += 1) {
      distance += (color[channel] - centers[center * 4 + channel]) ** 2;
    }

    if (distance < bestDistance) {
      best = center;
      bestDistance = distance;
    }
  }

  return best;
};

// How far from the model growth may go: the brushed pixels' own spread
// (90th percentile) with headroom, kept between a tight and a loose bound.
const getModelReach = (
  lab: WindowLab,
  seeds: readonly number[],
  centers: Float32Array
) => {
  const color = new Float32Array(4);
  const distances = seeds
    .map((seed) => nearestCenter(lab(seed, color), centers))
    .sort((a, b) => a - b);
  const spread = distances[Math.floor(distances.length * 0.9)] ?? 0;

  return Math.min(40, Math.max(10, spread * 1.5 + 8));
};
