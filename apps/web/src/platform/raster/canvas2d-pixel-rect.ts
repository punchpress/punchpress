import type {
  RasterDirtyRegion,
  RasterMatrix,
  RasterPixelSize,
  RasterRect,
} from "@punchpress/engine";

// Float noise from inverted matrices must not grow a bound by a whole px.
const EPSILON = 1e-6;

/** Whole-px bounds of `rect` mapped through `matrix`. */
export const mapRect = (
  matrix: RasterMatrix,
  rect: Readonly<RasterRect>
): RasterDirtyRegion => {
  const xs: number[] = [];
  const ys: number[] = [];

  for (const [x, y] of [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x, rect.y + rect.height],
    [rect.x + rect.width, rect.y + rect.height],
  ]) {
    xs.push(matrix.a * x + matrix.c * y + matrix.e);
    ys.push(matrix.b * x + matrix.d * y + matrix.f);
  }

  const x = Math.floor(Math.min(...xs) + EPSILON);
  const y = Math.floor(Math.min(...ys) + EPSILON);

  return {
    height: Math.ceil(Math.max(...ys) - EPSILON) - y,
    width: Math.ceil(Math.max(...xs) - EPSILON) - x,
    x,
    y,
  };
};

/** Canvas px that a plane `rect` reaches, or null when it misses. */
export const getPixelRegion = (
  matrix: RasterMatrix,
  rect: Readonly<RasterRect>,
  canvas: { height: number; width: number }
) =>
  intersect(mapRect(matrix, rect), {
    height: canvas.height,
    width: canvas.width,
    x: 0,
    y: 0,
  });

export const intersect = (
  a: Readonly<RasterRect>,
  b: Readonly<RasterRect>
): RasterDirtyRegion | null => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);

  return right > x && bottom > y
    ? { height: bottom - y, width: right - x, x, y }
    : null;
};

/** Surface-local units -> Canvas px for a Canvas of `pixelSize` at `bounds`. */
export const getSurfaceToPixels = (
  pixelSize: Readonly<RasterPixelSize>,
  bounds: Readonly<RasterRect>
): RasterMatrix => {
  const scaleX = pixelSize.width / bounds.width;
  const scaleY = pixelSize.height / bounds.height;

  return {
    a: scaleX,
    b: 0,
    c: 0,
    d: scaleY,
    e: -bounds.x * scaleX,
    f: -bounds.y * scaleY,
  };
};
