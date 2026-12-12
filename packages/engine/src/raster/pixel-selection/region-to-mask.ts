import type { PixelRegion } from "./flood";
import { createMask, type SelectionMask, trimMask } from "./mask";

// Coverage of a member / outsider by how many of its 3×3 neighborhood are
// members: the box average, held on its own side of 50%.
const MEMBER_COVERAGE = Uint8Array.from({ length: 10 }, (_, count) =>
  Math.max(128, Math.round((count * 255) / 9))
);
const OUTSIDER_COVERAGE = Uint8Array.from({ length: 10 }, (_, count) =>
  Math.min(127, Math.round((count * 255) / 9))
);

/**
 * A region as a Selection Mask. Anti-aliasing softens the one-pixel band on
 * each side of the edge from a 3×3 box average while keeping members at
 * 128 or more and outsiders below 128, so the 50% outline is unchanged.
 * The plane's edge extends outward, so a region touching it stays solid.
 */
export const regionToMask = (
  region: PixelRegion | null,
  antiAlias: boolean
): SelectionMask | null => {
  if (!region || region.bounds.width === 0) {
    return null;
  }

  const { bounds, planeHeight, planeWidth, rect } = region;
  const pad = antiAlias ? 1 : 0;
  const x0 = Math.max(0, bounds.x - pad);
  const y0 = Math.max(0, bounds.y - pad);
  const x1 = Math.min(planeWidth, bounds.x + bounds.width + pad);
  const y1 = Math.min(planeHeight, bounds.y + bounds.height + pad);
  const maskWidth = x1 - x0;
  const mask = createMask(planeWidth, planeHeight, {
    height: y1 - y0,
    width: maskWidth,
    x: x0,
    y: y0,
  });
  // Membership on plane row `y` for columns x0 - 1 .. x1 (shifted by one),
  // with the plane edge repeated and outside the window empty.
  const readRow = (y: number, out: Uint8Array) => {
    const rowY = Math.min(planeHeight - 1, Math.max(0, y)) - rect.y;

    out.fill(0);

    if (rowY < 0 || rowY >= rect.height) {
      return out;
    }

    const source = rowY * rect.width - rect.x;
    const from = Math.max(x0 - 1, rect.x);
    const to = Math.min(x1, rect.x + rect.width - 1);

    for (let x = from; x <= to; x += 1) {
      out[x - x0 + 1] = region.data[source + x];
    }

    if (x0 === 0) {
      out[0] = out[1];
    }

    if (x1 === planeWidth) {
      out[maskWidth + 1] = out[maskWidth];
    }

    return out;
  };
  let above = readRow(y0 - 1, new Uint8Array(maskWidth + 2));
  let middle = readRow(y0, new Uint8Array(maskWidth + 2));
  let below = readRow(y0 + 1, new Uint8Array(maskWidth + 2));

  for (let y = y0; y < y1; y += 1) {
    const maskRow = (y - y0) * maskWidth;

    for (let column = 0; column < maskWidth; column += 1) {
      const member = middle[column + 1];

      if (!antiAlias) {
        mask.data[maskRow + column] = member * 255;
        continue;
      }

      const count =
        above[column] +
        above[column + 1] +
        above[column + 2] +
        middle[column] +
        member +
        middle[column + 2] +
        below[column] +
        below[column + 1] +
        below[column + 2];

      mask.data[maskRow + column] = member
        ? MEMBER_COVERAGE[count]
        : OUTSIDER_COVERAGE[count];
    }

    const recycled = above;

    above = middle;
    middle = below;
    below = readRow(y + 2, recycled);
  }

  return trimMask(mask);
};
