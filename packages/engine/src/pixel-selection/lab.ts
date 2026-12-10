import type { RasterPlanePixels, RasterRect } from "../raster/contracts";

const LINEAR = Float32Array.from({ length: 256 }, (_, value) => {
  const channel = value / 255;

  return channel <= 0.040_45
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
});

/**
 * CIE Lab (D65) plus alpha on Lab's 0..100 scale, four floats per pixel of
 * `rect`, so one Euclidean distance compares color and transparency.
 */
export const toLab = (pixels: RasterPlanePixels, rect: RasterRect) => {
  const lab = new Float32Array(rect.width * rect.height * 4);
  const { data, width } = pixels;

  for (let y = 0; y < rect.height; y += 1) {
    for (let x = 0; x < rect.width; x += 1) {
      const source = ((rect.y + y) * width + rect.x + x) * 4;
      const target = (y * rect.width + x) * 4;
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
