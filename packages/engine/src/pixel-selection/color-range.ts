import type { RasterPlanePixels } from "../raster/contracts";
import { createFullMask, type SelectionMask, trimMask } from "./mask";

export type RgbColor = { b: number; g: number; r: number };

export type ColorRangeOptions = {
  colors: readonly RgbColor[];
  /** Colors the subtract eyedropper picked; they reduce coverage. */
  excludedColors?: readonly RgbColor[];
  /** 0..200. Full coverage within half of it, fading to none at it. */
  fuzziness: number;
  invert?: boolean;
};

export const COLOR_RANGE_FUZZINESS = { default: 40, max: 200, min: 0 };

/**
 * Select > Color Range: each pixel's coverage falls off with its largest
 * RGB channel difference `d` from the nearest sampled color. With fuzziness
 * `F`, `d <= F / 2` is fully selected and coverage fades linearly to zero at
 * `d = F`, so soft edges come out partly selected. Excluded colors scale
 * coverage by the complement of their own falloff. Transparent pixels count
 * by their alpha. Null when nothing is selected.
 */
export const colorRangeMask = (
  pixels: RasterPlanePixels,
  { colors, excludedColors = [], fuzziness, invert = false }: ColorRangeOptions
): SelectionMask | null => {
  const mask = createFullMask(pixels.width, pixels.height);
  const words = new Uint32Array(
    pixels.data.buffer,
    pixels.data.byteOffset,
    mask.data.length
  );
  const falloff = createFalloff(fuzziness);
  const included = packColors(colors);
  const excluded = packColors(excludedColors);

  for (let index = 0; index < mask.data.length; index += 1) {
    const word = words[index];
    const coverage =
      falloff[nearestDistance(word, included)] *
      (1 - falloff[nearestDistance(word, excluded)]) *
      ((word >>> 24) / 255);

    mask.data[index] = (invert ? 1 - coverage : coverage) * 255;
  }

  return trimMask(mask);
};

// Coverage by channel distance 0..256 (256: no sample at all).
const createFalloff = (fuzziness: number) => {
  const fuzz = Math.min(
    COLOR_RANGE_FUZZINESS.max,
    Math.max(COLOR_RANGE_FUZZINESS.min, fuzziness)
  );
  const solid = fuzz / 2;

  return Float32Array.from({ length: 257 }, (_, distance) => {
    if (distance <= solid) {
      return 1;
    }

    return distance < fuzz ? (fuzz - distance) / (fuzz - solid) : 0;
  });
};

const packColors = (colors: readonly RgbColor[]) =>
  Int32Array.from(colors, ({ b, g, r }) => r | (g << 8) | (b << 16));

const nearestDistance = (word: number, samples: Int32Array) => {
  const r = word & 0xff;
  const g = (word >>> 8) & 0xff;
  const b = (word >>> 16) & 0xff;
  let best = 256;

  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    const distance = Math.max(
      Math.abs(r - (sample & 0xff)),
      Math.abs(g - ((sample >>> 8) & 0xff)),
      Math.abs(b - ((sample >>> 16) & 0xff))
    );

    best = distance < best ? distance : best;
  }

  return best;
};
