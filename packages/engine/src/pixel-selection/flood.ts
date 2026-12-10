import type { RasterPlanePixels, RasterRect } from "../raster/contracts";

/**
 * A hard-edged pixel set over a window (`rect`) of a plane: `data` holds
 * rect.width * rect.height flags, 1 for a member. `bounds` encloses every
 * member in plane px. Pixel-sampling selections build one, then
 * `regionToMask` turns it into a Selection Mask.
 */
export type PixelRegion = {
  bounds: RasterRect;
  data: Uint8Array;
  planeHeight: number;
  planeWidth: number;
  rect: RasterRect;
};

export type FloodOptions = {
  contiguous: boolean;
  /** Largest per-channel (RGBA) difference from the seed color, 0..255. */
  tolerance: number;
};

export type Extent = {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
};

/**
 * Photoshop's Magic Wand: pixels whose every RGBA channel is within
 * `tolerance` of a seed pixel's. Contiguous fills scanline by scanline from
 * each seed, each matching against its own seed's color; otherwise every
 * matching pixel on the plane joins. Null when no seed is on the plane.
 */
export const floodSelect = (
  pixels: RasterPlanePixels,
  seeds: readonly { x: number; y: number }[],
  { contiguous, tolerance }: FloodOptions
): PixelRegion | null => {
  const { width, height } = pixels;
  const region = createRegion(width, height, {
    height,
    width,
    x: 0,
    y: 0,
  });
  const extent = { maxX: -1, maxY: -1, minX: width, minY: height };
  const colors = new Uint32Array(
    pixels.data.buffer,
    pixels.data.byteOffset,
    width * height
  );
  // Pixels a contiguous fill tested and rejected, stamped with the fill's
  // generation so the next seed retests them against its own color.
  const rejected = contiguous ? new Uint8Array(width * height) : null;
  let generation = 0;

  for (const point of seeds) {
    const x = Math.floor(point.x);
    const y = Math.floor(point.y);
    const index = y * width + x;

    if (x < 0 || y < 0 || x >= width || y >= height || region.data[index]) {
      continue;
    }

    const fill = { colors, extent, region, seed: colors[index], tolerance };

    if (rejected) {
      generation = generation === 255 ? 1 : generation + 1;

      if (generation === 1) {
        rejected.fill(0);
      }

      fillSpans({ ...fill, generation, rejected }, index);
    } else {
      fillGlobal(fill);
    }
  }

  if (extent.maxX < 0) {
    return null;
  }

  region.bounds = toRect(extent);
  return region;
};

export const createRegion = (
  planeWidth: number,
  planeHeight: number,
  rect: RasterRect
): PixelRegion => ({
  bounds: { height: 0, width: 0, x: 0, y: 0 },
  data: new Uint8Array(rect.width * rect.height),
  planeHeight,
  planeWidth,
  rect,
});

export const toRect = (extent: Extent): RasterRect => ({
  height: extent.maxY - extent.minY + 1,
  width: extent.maxX - extent.minX + 1,
  x: extent.minX,
  y: extent.minY,
});

export const growExtent = (
  extent: Extent,
  left: number,
  y: number,
  right: number
) => {
  extent.minX = Math.min(extent.minX, left);
  extent.maxX = Math.max(extent.maxX, right);
  extent.minY = Math.min(extent.minY, y);
  extent.maxY = Math.max(extent.maxY, y);
};

type Fill = {
  colors: Uint32Array;
  extent: Extent;
  region: PixelRegion;
  seed: number;
  tolerance: number;
};

// Compares little-endian RGBA words channel by channel.
const matches = (color: number, seed: number, tolerance: number) =>
  Math.abs((color & 0xff) - (seed & 0xff)) <= tolerance &&
  Math.abs(((color >>> 8) & 0xff) - ((seed >>> 8) & 0xff)) <= tolerance &&
  Math.abs(((color >>> 16) & 0xff) - ((seed >>> 16) & 0xff)) <= tolerance &&
  Math.abs((color >>> 24) - (seed >>> 24)) <= tolerance;

const fillGlobal = ({ colors, extent, region, seed, tolerance }: Fill) => {
  const { data } = region;
  const { height, width } = region.rect;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let left = -1;
    let right = -1;

    for (let x = 0; x < width; x += 1) {
      if (!data[row + x] && matches(colors[row + x], seed, tolerance)) {
        data[row + x] = 1;
        left = left < 0 ? x : left;
        right = x;
      }
    }

    if (left >= 0) {
      growExtent(extent, left, y, right);
    }
  }
};

// Span fill: each popped pixel widens to a full horizontal run, then queues
// the first pixel of every open run directly above and below it. `rejected`
// keeps each pixel's color test to once per fill. The loops are written out
// inline because they run over tens of millions of pixels.
const fillSpans = (
  fill: Fill & { generation: number; rejected: Uint8Array },
  start: number
) => {
  const { colors, extent, generation, rejected, seed, tolerance } = fill;
  const { data } = fill.region;
  const { height, width } = fill.region.rect;
  const stack: number[] = [start];

  while (stack.length > 0) {
    const index = stack.pop() as number;

    if (data[index] || rejected[index] === generation) {
      continue;
    }

    if (!matches(colors[index], seed, tolerance)) {
      rejected[index] = generation;
      continue;
    }

    const y = (index / width) | 0;
    const row = y * width;
    let left = index - row;
    let right = left;

    data[index] = 1;

    while (left > 0) {
      const next = row + left - 1;

      if (data[next] || rejected[next] === generation) {
        break;
      }

      if (!matches(colors[next], seed, tolerance)) {
        rejected[next] = generation;
        break;
      }

      data[next] = 1;
      left -= 1;
    }

    while (right < width - 1) {
      const next = row + right + 1;

      if (data[next] || rejected[next] === generation) {
        break;
      }

      if (!matches(colors[next], seed, tolerance)) {
        rejected[next] = generation;
        break;
      }

      data[next] = 1;
      right += 1;
    }

    growExtent(extent, left, y, right);

    for (let side = -1; side <= 1; side += 2) {
      const nextY = y + side;

      if (nextY < 0 || nextY >= height) {
        continue;
      }

      const nextRow = nextY * width;
      let inRun = false;

      for (let x = left; x <= right; x += 1) {
        const next = nextRow + x;
        let open = false;

        if (!data[next] && rejected[next] !== generation) {
          open = matches(colors[next], seed, tolerance);

          if (!open) {
            rejected[next] = generation;
          }
        }

        if (open && !inRun) {
          stack.push(next);
        }

        inRun = open;
      }
    }
  }
};
