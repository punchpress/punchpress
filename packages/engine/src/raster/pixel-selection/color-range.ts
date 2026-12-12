import type { RasterPlanePixels } from "../contracts";
import { createFullMask, type SelectionMask, trimMask } from "./mask";

export type RgbColor = { b: number; g: number; r: number };

export type ColorRangeOptions = {
  colors: readonly RgbColor[];
  excludedColors?: readonly RgbColor[];
  fuzziness: number;
  invert?: boolean;
};

export const COLOR_RANGE_FUZZINESS = { default: 40, max: 200, min: 0 };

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
