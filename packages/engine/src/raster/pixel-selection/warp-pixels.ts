import { applyMatrixToPoint } from "../../affine-matrix";
import type { RasterPoint } from "../contracts";
import {
  createMask,
  getMaskCoverage,
  type SelectionMask,
  trimMask,
  translateMask,
} from "./mask";
import type { PixelBuffer } from "./pixel-buffer";
import { boxQuad, projectToSource, type Quad } from "./quad";

export const warpSelection = (mask: SelectionMask, q: Quad) => {
  const dx = q.points[0].x - mask.rect.x,
    dy = q.points[0].y - mask.rect.y;
  if (
    Number.isInteger(dx) &&
    Number.isInteger(dy) &&
    boxQuad(mask.rect).points.every(
      (p, i) => p.x + dx === q.points[i].x && p.y + dy === q.points[i].y
    )
  ) {
    return dx || dy ? translateMask(mask, dx, dy) : mask;
  }
  const rect = extent(q.points, mask.planeWidth, mask.planeHeight);
  if (!rect.width || !rect.height) return null;
  const out = createMask(mask.planeWidth, mask.planeHeight, rect);
  const inverse = projectToSource(q.points);
  for (let y = 0; y < rect.height; y++) {
    for (let x = 0; x < rect.width; x++) {
      const uv = inverse(x + rect.x + 0.5, y + rect.y + 0.5);
      const u = uv.x * mask.rect.width + mask.rect.x - 0.5,
        v = uv.y * mask.rect.height + mask.rect.y - 0.5;
      const i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      out.data[y * rect.width + x] =
        (1 - b) *
          ((1 - a) * getMaskCoverage(mask, i, j) +
            a * getMaskCoverage(mask, i + 1, j)) +
        b *
          ((1 - a) * getMaskCoverage(mask, i, j + 1) +
            a * getMaskCoverage(mask, i + 1, j + 1));
    }
  }
  return trimMask(out);
};

export const liftPixels = (
  buffer: PixelBuffer,
  mask: SelectionMask,
  copy: boolean
) => {
  const { width, height, data, toPixels, coverage, toPlane, plane } = buffer;
  const base = data.slice();
  const corners = [
    { x: mask.rect.x, y: mask.rect.y },
    { x: mask.rect.x + mask.rect.width, y: mask.rect.y },
    { x: mask.rect.x, y: mask.rect.y + mask.rect.height },
    { x: mask.rect.x + mask.rect.width, y: mask.rect.y + mask.rect.height },
  ];
  const src = extent(
    corners.map((p) => applyMatrixToPoint(toPixels, p)),
    width,
    height
  );
  const alpha = new Uint8ClampedArray(src.width * src.height);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const px = x + src.x,
        py = y + src.y,
        i = (py * width + px) * 4 + 3;
      const amount = coverage(px + 0.5, py + 0.5) * data[i];
      alpha[y * src.width + x] = amount;
      if (!copy) base[i] = data[i] - amount;
    }
  }
  return (q: Quad, final: boolean) => {
    const result = base.slice();
    const region = extent(
      q.points.map((p) => applyMatrixToPoint(toPixels, p)),
      width,
      height
    );
    const inverse = projectToSource(q.points);
    const radius = final ? 2 : 1;
    for (let y = region.y; y < region.y + region.height; y++) {
      for (let x = region.x; x < region.x + region.width; x++) {
        const p = applyMatrixToPoint(toPlane, { x: x + 0.5, y: y + 0.5 });
        if (p.x < 0 || p.y < 0 || p.x >= plane.width || p.y >= plane.height)
          continue;
        const uv = inverse(p.x, p.y);
        const source = applyMatrixToPoint(toPixels, {
          x: mask.rect.x + uv.x * mask.rect.width,
          y: mask.rect.y + uv.y * mask.rect.height,
        });
        const u = source.x - 0.5,
          v = source.y - 0.5;
        let r = 0,
          g = 0,
          b = 0,
          a = 0;
        const left = Math.floor(u),
          top = Math.floor(v);
        if (
          Math.abs(u - Math.round(u)) < 1e-8 &&
          Math.abs(v - Math.round(v)) < 1e-8
        ) {
          const i = Math.round(u),
            j = Math.round(v);
          if (
            i < src.x ||
            j < src.y ||
            i >= src.x + src.width ||
            j >= src.y + src.height
          )
            continue;
          const k = (j * width + i) * 4;
          a = alpha[(j - src.y) * src.width + i - src.x];
          r = a * data[k];
          g = a * data[k + 1];
          b = a * data[k + 2];
        } else
          for (let j = top - radius + 1; j <= top + radius; j++) {
            if (j < src.y || j >= src.y + src.height) continue;
            const wy = weight(Math.abs(j - v), final);
            for (let i = left - radius + 1; i <= left + radius; i++) {
              if (i < src.x || i >= src.x + src.width) continue;
              const k = (j * width + i) * 4;
              const amount =
                alpha[(j - src.y) * src.width + i - src.x] *
                wy *
                weight(Math.abs(i - u), final);
              r += amount * data[k];
              g += amount * data[k + 1];
              b += amount * data[k + 2];
              a += amount;
            }
          }
        if (a <= 0) continue;
        const k = (y * width + x) * 4;
        const bg = base[k + 3] * (1 - Math.min(255, a) / 255);
        result[k] = (r + bg * base[k]) / (a + bg);
        result[k + 1] = (g + bg * base[k + 1]) / (a + bg);
        result[k + 2] = (b + bg * base[k + 2]) / (a + bg);
        result[k + 3] = a + bg;
      }
    }
    return result;
  };
};

const weight = (d: number, cubic: boolean) =>
  cubic
    ? d <= 1
      ? 1 + d * d * (1.5 * d - 2.5)
      : -0.5 * (d - 1) * (d - 2) ** 2
    : 1 - d;
const extent = (points: RasterPoint[], width: number, height: number) => {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const x = Math.max(0, Math.floor(Math.min(...xs))),
    y = Math.max(0, Math.floor(Math.min(...ys)));
  return {
    x,
    y,
    width: Math.max(0, Math.min(width, Math.ceil(Math.max(...xs))) - x),
    height: Math.max(0, Math.min(height, Math.ceil(Math.max(...ys))) - y),
  };
};
