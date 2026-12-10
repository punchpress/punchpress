import type { RasterPlanePixels } from "../raster/contracts";

const LINEAR = Float32Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;

  return channel <= 0.040_45
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
});

export const LAB_TILE_SIZE = 64;
const TILE_SHIFT = 6;
const TILE_MASK = LAB_TILE_SIZE - 1;

/** Plane px converted to Lab on first touch, one 64 px tile at a time. */
export type LabTiles = {
  tile: (x: number, y: number) => Float32Array;
};

// One cache per sampled plane, so a stroke's live previews share it and it
// goes away with the pixels.
const cache = new WeakMap<RasterPlanePixels, LabTiles>();

/**
 * CIE Lab (D65) plus alpha on Lab's 0..100 scale, four floats per pixel, so
 * one Euclidean distance compares color and transparency. Read a pixel at
 * `tile(x, y)[labOffset(x, y)]`.
 */
export const getLabTiles = (pixels: RasterPlanePixels): LabTiles => {
  let tiles = cache.get(pixels);

  if (!tiles) {
    const columns = Math.ceil(pixels.width / LAB_TILE_SIZE);
    const computed: Float32Array[] = [];

    tiles = {
      tile: (x, y) => {
        const key = (y >> TILE_SHIFT) * columns + (x >> TILE_SHIFT);

        computed[key] ??= computeTile(
          pixels,
          x & ~TILE_MASK,
          y & ~TILE_MASK
        );
        return computed[key];
      },
    };
    cache.set(pixels, tiles);
  }

  return tiles;
};

export const labOffset = (x: number, y: number) =>
  (((y & TILE_MASK) << TILE_SHIFT) + (x & TILE_MASK)) << 2;

const computeTile = (
  { data, height, width }: RasterPlanePixels,
  left: number,
  top: number
) => {
  const lab = new Float32Array(LAB_TILE_SIZE * LAB_TILE_SIZE * 4);

  for (let y = top; y < Math.min(height, top + LAB_TILE_SIZE); y += 1) {
    for (let x = left; x < Math.min(width, left + LAB_TILE_SIZE); x += 1) {
      const source = (y * width + x) * 4;
      const target = labOffset(x, y);
      const r = LINEAR[data[source]];
      const g = LINEAR[data[source + 1]];
      const b = LINEAR[data[source + 2]];
      const fx = pivot((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.950_47);
      const fy = pivot(0.2126 * r + 0.7152 * g + 0.0722 * b);
      const fz = pivot((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.088_83);

      lab[target] = 116 * fy - 16;
      lab[target + 1] = 500 * (fx - fy);
      lab[target + 2] = 200 * (fy - fz);
      lab[target + 3] = (data[source + 3] * 100) / 255;
    }
  }

  return lab;
};

const pivot = (value: number) =>
  value > 0.008_856 ? Math.cbrt(value) : 7.787 * value + 16 / 116;
