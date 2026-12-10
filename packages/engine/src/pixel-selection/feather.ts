import { boxSumAxis } from "./box-sum";
import { createMask, type SelectionMask, trimMask } from "./mask";

const BOX_PASSES = 3;

/**
 * Softens a mask edge by `radius` plane px: three box blurs approximate a
 * Gaussian. The mask grows by the blur reach, clipped to the plane.
 */
export const featherMask = (
  mask: SelectionMask | null,
  radius: number
): SelectionMask | null => {
  const box = Math.round(radius / 2);

  if (!mask || box < 1) {
    return mask;
  }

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
    buffer = boxSumAxis(buffer, width, height, box, pass % 2 === 0);
    for (let index = 0; index < buffer.length; index += 1) {
      buffer[index] /= size;
    }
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
