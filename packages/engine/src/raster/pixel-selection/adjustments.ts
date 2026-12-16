import type { PixelBuffer } from "./pixel-buffer";

export const defaults = {
  brightness: 0,
  contrast: 0,
  hue: 0,
  saturation: 0,
  lightness: 0,
  black: 0,
  white: 255,
  gamma: 1,
  low: 0,
  high: 255,
};
export type Adjustment = typeof defaults;
export type Family = "Brightness / Contrast" | "Hue / Saturation" | "Levels";

export const histogram = (source: PixelBuffer) => {
  const bins = new Array<number>(128).fill(0);
  eachPixel(source, (i, w) => {
    const { data } = source;
    bins[
      Math.floor(
        (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 2
      )
    ] += (w * data[i + 3]) / 255;
  });
  const peak = Math.max(1, ...bins);
  return bins.map((value) => Math.log1p(value) / Math.log1p(peak));
};

export const adjust = (source: PixelBuffer, settings: Adjustment) => {
  const {
    brightness,
    contrast,
    black,
    white,
    gamma,
    low,
    high,
    hue,
    saturation,
    lightness,
  } = settings;
  const slope = (101 + contrast) / (101 - contrast);
  const lookup = Uint8ClampedArray.from({ length: 256 }, (_, v) => {
    const tone = clamp(
      ((v - 127.5) * slope + 127.5 + brightness * 2.55 - black) /
        (white - black)
    );
    return low + (high - low) * tone ** (1 / gamma);
  });
  const { data } = source;
  const result = data.slice();
  const hsl = hue || saturation || lightness;
  eachPixel(source, (i, w) => {
    const r = lookup[data[i]],
      g = lookup[data[i + 1]],
      b = lookup[data[i + 2]];
    if (!hsl) {
      result[i] = data[i] + (r - data[i]) * w;
      result[i + 1] = data[i + 1] + (g - data[i + 1]) * w;
      result[i + 2] = data[i + 2] + (b - data[i + 2]) * w;
      return;
    }
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b),
      delta = hi - lo;
    const h = delta
      ? ((hi === r
          ? (g - b) / delta
          : hi === g
            ? 2 + (b - r) / delta
            : 4 + (r - g) / delta) *
          60 +
          hue +
          360) %
        360
      : 0;
    const l = (hi + lo) / 510;
    const s = delta ? delta / 255 / (1 - Math.abs(2 * l - 1)) : 0;
    const sat =
      saturation > 0 && delta
        ? s + ((1 - s) * saturation) / 100
        : s * (1 + Math.min(0, saturation) / 100);
    const light = l + ((lightness > 0 ? 1 - l : l) * lightness) / 100;
    const chroma = (1 - Math.abs(2 * light - 1)) * sat;
    for (let c = 0; c < 3; c++) {
      const k = (h / 30 + 12 - c * 4) % 12;
      const value =
        (light - (chroma / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
      result[i + c] = data[i + c] + (value - data[i + c]) * w;
    }
  });
  return result;
};

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const eachPixel = (
  source: PixelBuffer,
  apply: (i: number, w: number) => void
) => {
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const i = 4 * (y * source.width + x);
      if (!source.data[i + 3]) continue;
      const w = source.coverage(x + 0.5, y + 0.5);
      if (w) apply(i, w);
    }
  }
};
