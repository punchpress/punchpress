import type {
  RasterPixelSize,
  RasterPlanePixels,
  RasterRect,
} from "../raster/contracts";

/** Edge strength (0..1) per plane pixel, read lazily. */
export type EdgeMap = RasterPixelSize & {
  getStrength: (x: number, y: number) => number;
};

const TILE_SIZE = 128;
/** A full black-to-white step under the Sobel kernel. */
const SOBEL_STEP = 4 * 255;

/**
 * Sobel gradient magnitude of the plane composite, computed per 128 px tile
 * on first touch and cached. A tile whose pixels are unavailable reads as
 * flat and is retried on the next touch.
 */
export const createEdgeMap = (
  plane: RasterPixelSize,
  readPixels: (rect: RasterRect) => RasterPlanePixels | null
): EdgeMap => {
  const columns = Math.ceil(plane.width / TILE_SIZE);
  const tiles = new Map<number, Float32Array>();

  const getTile = (tileX: number, tileY: number) => {
    const key = tileY * columns + tileX;
    const cached = tiles.get(key);

    if (cached) {
      return cached;
    }

    const tile = computeTile(plane, tileX, tileY, readPixels);

    if (!tile) {
      return null;
    }

    tiles.set(key, tile);
    return tile;
  };

  return {
    ...plane,
    getStrength: (x, y) => {
      if (x < 0 || y < 0 || x >= plane.width || y >= plane.height) {
        return 0;
      }

      const tileX = Math.floor(x / TILE_SIZE);
      const tileY = Math.floor(y / TILE_SIZE);
      const tile = getTile(tileX, tileY);

      return tile
        ? tile[(y - tileY * TILE_SIZE) * TILE_SIZE + (x - tileX * TILE_SIZE)]
        : 0;
    },
  };
};

const computeTile = (
  plane: RasterPixelSize,
  tileX: number,
  tileY: number,
  readPixels: (rect: RasterRect) => RasterPlanePixels | null
) => {
  const x0 = Math.max(0, tileX * TILE_SIZE - 1);
  const y0 = Math.max(0, tileY * TILE_SIZE - 1);
  const x1 = Math.min(plane.width, (tileX + 1) * TILE_SIZE + 1);
  const y1 = Math.min(plane.height, (tileY + 1) * TILE_SIZE + 1);
  const pixels = readPixels({ height: y1 - y0, width: x1 - x0, x: x0, y: y0 });

  if (!pixels) {
    return null;
  }

  const { width, height } = pixels;
  const tone = new Float32Array(width * height);
  const alpha = new Float32Array(width * height);

  for (let index = 0; index < tone.length; index += 1) {
    const offset = index * 4;
    const a = pixels.data[offset + 3] / 255;
    const luminance =
      0.299 * pixels.data[offset] +
      0.587 * pixels.data[offset + 1] +
      0.114 * pixels.data[offset + 2];

    // Composited over white so transparent areas read as paper.
    tone[index] = luminance * a + 255 * (1 - a);
    alpha[index] = 255 * a;
  }

  const tile = new Float32Array(TILE_SIZE * TILE_SIZE);
  const tileLeft = tileX * TILE_SIZE;
  const tileTop = tileY * TILE_SIZE;
  const tileRight = Math.min(plane.width, tileLeft + TILE_SIZE);
  const tileBottom = Math.min(plane.height, tileTop + TILE_SIZE);

  for (let y = tileTop; y < tileBottom; y += 1) {
    for (let x = tileLeft; x < tileRight; x += 1) {
      const column = x - x0;
      const row = y - y0;
      const strength = Math.max(
        sobel(tone, width, height, column, row),
        sobel(alpha, width, height, column, row)
      );

      tile[(y - tileTop) * TILE_SIZE + (x - tileLeft)] = Math.min(
        1,
        strength / SOBEL_STEP
      );
    }
  }

  return tile;
};

const sobel = (
  values: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number
) => {
  const at = (dx: number, dy: number) => {
    const sx = Math.min(width - 1, Math.max(0, x + dx));
    const sy = Math.min(height - 1, Math.max(0, y + dy));

    return values[sy * width + sx];
  };
  const gx =
    at(1, -1) +
    2 * at(1, 0) +
    at(1, 1) -
    at(-1, -1) -
    2 * at(-1, 0) -
    at(-1, 1);
  const gy =
    at(-1, 1) +
    2 * at(0, 1) +
    at(1, 1) -
    at(-1, -1) -
    2 * at(0, -1) -
    at(1, -1);

  return Math.hypot(gx, gy);
};
