import { boxSumAxis } from "./box-sum";
import { createMask, type SelectionMask, trimMask } from "./mask";

const BOX_PASSES = 3;

/**
 * Softens a mask edge by `radius` plane px: three box blurs of half-width
 * radius / 2 approximate a Gaussian of variance b(b + 1). Below 2 px no whole
 * box fits, so each pass mixes a 1 px box with the unblurred mask to keep
 * that variance, and Photoshop's 0.1 px minimum still softens. The mask
 * grows by the blur reach, clipped to the plane.
 */
export const featherMask = (
  mask: SelectionMask | null,
  radius: number
): SelectionMask | null => {
  if (!(mask && radius > 0)) {
    return mask;
  }

  const half = radius / 2;
  const box = radius >= 2 ? Math.round(half) : 1;
  const mix = radius >= 2 ? 1 : (half * (half + 1)) / 2;

  const reach = box * BOX_PASSES;
  const x = Math.max(0, mask.rect.x - reach);
  const y = Math.max(0, mask.rect.y - reach);
  const right = Math.min(
    mask.planeWidth,
    mask.rect.x + mask.rect.width + reach
  );
  const bottom = Math.min(
    mask.planeHeight,
    mask.rect.y + mask.rect.height + reach
  );
  const width = right - x;
  const height = bottom - y;
  let buffer = new Float32Array(width * height);

  for (let row = 0; row < mask.rect.height; row += 1) {
    for (let column = 0; column < mask.rect.width; column += 1) {
      buffer[(row + mask.rect.y - y) * width + column + mask.rect.x - x] =
        mask.data[row * mask.rect.width + column];
    }
  }

  const size = box * 2 + 1;

  for (let pass = 0; pass < BOX_PASSES * 2; pass += 1) {
    const sums = boxSumAxis(buffer, width, height, box, pass % 2 === 0);

    for (let index = 0; index < sums.length; index += 1) {
      sums[index] = (1 - mix) * buffer[index] + (mix * sums[index]) / size;
    }
    buffer = sums;
  }

  const result = createMask(mask.planeWidth, mask.planeHeight, {
    height,
    width,
    x,
    y,
  });

  for (let index = 0; index < buffer.length; index += 1) {
    result.data[index] = Math.round(buffer[index]);
  }

  return trimMask(result);
};
