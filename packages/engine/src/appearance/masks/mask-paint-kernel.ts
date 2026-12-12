import { parseColor, toRgb } from "@punchpress/punch-schema";
import type { RasterDab, RasterRect } from "../../raster/contracts";

const MIN_SOFT_PEAK_COVERAGE = 0.08;

export interface DabKernel {
  cos: number;
  hardness: number;
  limit: number;
  peak: number;
  radius: number;
  scaleX: number;
  scaleY: number;
  sin: number;
}

export const getDabKernel = (dab: RasterDab): DabKernel | null => {
  const radiusX = dab.size / 2;
  const radiusY = (dab.size * dab.roundness) / 2;

  if (dab.tip.kind !== "round" || !(radiusX > 0 && radiusY > 0)) {
    return null;
  }

  const angle = (-dab.angle * Math.PI) / 180;
  const hardness = Math.min(1, Math.max(0, dab.hardness));
  const radius = Math.min(radiusX, radiusY);

  return {
    cos: Math.cos(angle),
    hardness,
    limit: hardness >= 1 ? ((radius + 0.5) / radius) ** 2 : 1,
    peak:
      MIN_SOFT_PEAK_COVERAGE +
      (1 - MIN_SOFT_PEAK_COVERAGE) * (1 - (1 - hardness) ** 4),
    radius,
    scaleX: 1 / radiusX,
    scaleY: 1 / radiusY,
    sin: Math.sin(angle),
  };
};

export const sampleKernel = (kernel: DabKernel, dx: number, dy: number) => {
  const nx = (dx * kernel.cos - dy * kernel.sin) * kernel.scaleX;
  const ny = (dx * kernel.sin + dy * kernel.cos) * kernel.scaleY;
  const distanceSquared = nx * nx + ny * ny;

  if (distanceSquared >= kernel.limit) {
    return 0;
  }

  const distance = Math.sqrt(distanceSquared);

  if (kernel.hardness >= 1) {
    const edge = kernel.radius + 0.5 - distance * kernel.radius;
    return edge > 1 ? 1 : edge;
  }

  if (distance <= kernel.hardness) {
    return kernel.peak;
  }

  const t = (distance - kernel.hardness) / (1 - kernel.hardness);
  return (1 - t * t * (3 - 2 * t)) * kernel.peak;
};

export const readRect = (
  data: Uint8ClampedArray,
  stride: number,
  rect: RasterRect
) => {
  const copy = new Uint8ClampedArray(rect.width * rect.height);

  for (let row = 0; row < rect.height; row += 1) {
    const offset = (rect.y + row) * stride + rect.x;
    copy.set(data.subarray(offset, offset + rect.width), row * rect.width);
  }

  return copy;
};

export const writeRect = (
  data: Uint8ClampedArray,
  stride: number,
  rect: RasterRect,
  values: Uint8ClampedArray
) => {
  for (let row = 0; row < rect.height; row += 1) {
    data.set(
      values.subarray(row * rect.width, (row + 1) * rect.width),
      (rect.y + row) * stride + rect.x
    );
  }
};

export const unionRect = (
  first: RasterRect | null,
  second: RasterRect
): RasterRect => {
  if (!first) {
    return second;
  }

  const x = Math.min(first.x, second.x);
  const y = Math.min(first.y, second.y);

  return {
    height: Math.max(first.y + first.height, second.y + second.height) - y,
    width: Math.max(first.x + first.width, second.x + second.width) - x,
    x,
    y,
  };
};

export const getLuminance = (color: string) => {
  const parsed = parseColor(color);

  if (!parsed) {
    return 0;
  }

  const { b, g, r } = toRgb(parsed.color);
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
};
