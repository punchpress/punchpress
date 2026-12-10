import type { RasterPlanePixels, RasterPoint } from "../raster/contracts";
import {
  createRegion,
  type Extent,
  growExtent,
  type PixelRegion,
  toRect,
} from "./flood";
import { toLab } from "./lab";

/** A Quick Selection brush stroke in plane px. */
export type QuickSelectStroke = {
  points: readonly RasterPoint[];
  radius: number;
};

// Largest Lab step between neighbors growth may cross: an edge stops it.
const EDGE_STEP = 14;
const MAX_CENTERS = 4;
const MAX_MODEL_SAMPLES = 1024;

/**
 * Photoshop's Quick Selection, approximated: pixels under the brush seed a
 * color model (a few k-means centers in Lab plus alpha), and the region
 * grows from them to neighbors that fit the model, never across a strong
 * edge. Growth stays in a window around the stroke so a drag on a huge
 * plane stays interactive.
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
  const lab = toLab(pixels, window);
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
        labDistance(lab, index, next) <= EDGE_STEP &&
        nearestCenter(lab, next, centers) <= reach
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

const getStrokeWindow = (
  { height, width }: RasterPlanePixels,
  { points, radius }: QuickSelectStroke
) => {
  if (points.length === 0) {
    return null;
  }

  const margin = radius + Math.max(64, radius * 4);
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

// Window indices under the brush, stamped every half radius along the path.
const getBrushedPixels = (
  { points, radius }: QuickSelectStroke,
  window: { height: number; width: number; x: number; y: number }
) => {
  const brushed = new Set<number>();
  const r = Math.max(0.5, radius);
  const stamp = ({ x, y }: RasterPoint) => {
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
  };

  points.forEach((point, index) => {
    const previous = points[index - 1] ?? point;
    const steps = Math.max(
      1,
      Math.ceil(
        Math.hypot(point.x - previous.x, point.y - previous.y) / (r / 2)
      )
    );

    for (let step = 1; step <= steps; step += 1) {
      stamp({
        x: previous.x + ((point.x - previous.x) * step) / steps,
        y: previous.y + ((point.y - previous.y) * step) / steps,
      });
    }
  });

  return [...brushed];
};

const labDistance = (lab: Float32Array, a: number, b: number) => {
  const dl = lab[a * 4] - lab[b * 4];
  const da = lab[a * 4 + 1] - lab[b * 4 + 1];
  const db = lab[a * 4 + 2] - lab[b * 4 + 2];
  const dt = lab[a * 4 + 3] - lab[b * 4 + 3];

  return Math.sqrt(dl * dl + da * da + db * db + dt * dt);
};

const nearestCenter = (
  lab: Float32Array,
  index: number,
  centers: Float32Array
) => {
  let best = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length; center += 4) {
    const dl = lab[index * 4] - centers[center];
    const da = lab[index * 4 + 1] - centers[center + 1];
    const db = lab[index * 4 + 2] - centers[center + 2];
    const dt = lab[index * 4 + 3] - centers[center + 3];

    best = Math.min(best, dl * dl + da * da + db * db + dt * dt);
  }

  return Math.sqrt(best);
};

// A few k-means centers over (a sample of) the brushed pixels.
const fitCenters = (lab: Float32Array, seeds: readonly number[]) => {
  const stride = Math.max(1, Math.floor(seeds.length / MAX_MODEL_SAMPLES));
  const samples = seeds.filter((_, index) => index % stride === 0);
  const count = Math.min(MAX_CENTERS, samples.length);
  const centers = new Float32Array(count * 4);

  for (let center = 0; center < count; center += 1) {
    const source = samples[Math.floor((center * samples.length) / count)];

    centers.set(lab.subarray(source * 4, source * 4 + 4), center * 4);
  }

  for (let iteration = 0; iteration < 6; iteration += 1) {
    const sums = new Float64Array(count * 5);

    for (const sample of samples) {
      const center = closestCenterIndex(lab, sample, centers);

      for (let channel = 0; channel < 4; channel += 1) {
        sums[center * 5 + channel] += lab[sample * 4 + channel];
      }

      sums[center * 5 + 4] += 1;
    }

    for (let center = 0; center < count; center += 1) {
      const members = sums[center * 5 + 4];

      for (let channel = 0; members > 0 && channel < 4; channel += 1) {
        centers[center * 4 + channel] = sums[center * 5 + channel] / members;
      }
    }
  }

  return centers;
};

const closestCenterIndex = (
  lab: Float32Array,
  index: number,
  centers: Float32Array
) => {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (let center = 0; center < centers.length / 4; center += 1) {
    let distance = 0;

    for (let channel = 0; channel < 4; channel += 1) {
      distance +=
        (lab[index * 4 + channel] - centers[center * 4 + channel]) ** 2;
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
  lab: Float32Array,
  seeds: readonly number[],
  centers: Float32Array
) => {
  const distances = seeds
    .map((seed) => nearestCenter(lab, seed, centers))
    .sort((a, b) => a - b);
  const spread = distances[Math.floor(distances.length * 0.9)] ?? 0;

  return Math.min(40, Math.max(10, spread * 1.5 + 8));
};
