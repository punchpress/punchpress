import type { RasterRect } from "../raster/contracts";
import { boxSumAxis } from "./box-sum";
import { squaredDistanceTransform } from "./distance";
import { featherMask } from "./feather";
import { combineMasks, createMask, type SelectionMask, trimMask } from "./mask";
import { copyMask, intersectRect } from "./mask-blit";

/** Select > Modify limits, in plane px, as Photoshop's dialogs clamp them. */
export const MODIFY_LIMITS = {
  border: { max: 200, min: 1 },
  contract: { max: 500, min: 1 },
  expand: { max: 500, min: 1 },
  feather: { max: 1000, min: 0.1 },
  smooth: { max: 500, min: 1 },
} as const;

export type ModifyCommand = keyof typeof MODIFY_LIMITS;

export type ContractOptions = {
  /** Photoshop's "Apply effect at canvas bounds": the plane edge contracts too. */
  applyAtCanvasBounds?: boolean;
};

const SELECTED = 128;

/** Grows the selection by `radius` px with a round structuring element. */
export const expandMask = (mask: SelectionMask, radius: number) => {
  const reach = Math.ceil(radius) + 1;
  const rect = intersectRect(growRect(mask.rect, reach), planeRect(mask));

  if (!rect) {
    return mask;
  }

  const source = toRect(mask, rect);
  const distances = squaredDistanceTransform(
    rect.width,
    rect.height,
    (index) => source.data[index] >= SELECTED
  );
  const limit = (radius + 1) ** 2;

  for (let index = 0; index < distances.length; index += 1) {
    const squared = distances[index];

    if (squared < limit) {
      const value = Math.round(
        Math.min(1, radius + 1 - Math.sqrt(squared)) * 255
      );

      if (value > source.data[index]) {
        source.data[index] = value;
      }
    }
  }

  return trimMask(source);
};

/** Shrinks the selection by `radius` px; null when nothing is left. */
export const contractMask = (
  mask: SelectionMask,
  radius: number,
  { applyAtCanvasBounds = false }: ContractOptions = {}
) => {
  // One px of margin holds the unselected pixels around the ROI; outside the
  // plane they count as unselected only with applyAtCanvasBounds.
  const area = growRect(mask.rect, 1);
  const plane = planeRect(mask);
  const distances = squaredDistanceTransform(
    area.width,
    area.height,
    (index) => {
      const x = area.x + (index % area.width);
      const y = area.y + Math.floor(index / area.width);

      if (x < 0 || y < 0 || x >= plane.width || y >= plane.height) {
        return applyAtCanvasBounds;
      }

      return getCoverage(mask, x, y) < SELECTED;
    }
  );
  const result = createMask(mask.planeWidth, mask.planeHeight, mask.rect);
  const { height, width } = mask.rect;

  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const index = row * width + column;
      const distance = Math.sqrt(
        distances[(row + 1) * area.width + column + 1]
      );
      const value = Math.round(
        Math.max(0, Math.min(1, distance - radius)) * 255
      );

      result.data[index] = Math.min(value, mask.data[index]);
    }
  }

  return trimMask(result);
};

/**
 * Rounds corners and drops specks: a pixel stays selected when most of the
 * (2r+1)² box around it is selected. The plane edge extends outward.
 */
export const smoothMask = (mask: SelectionMask, radius: number) => {
  const box = Math.round(radius);
  const rect = intersectRect(growRect(mask.rect, box), planeRect(mask));

  if (!(rect && box >= 1)) {
    return mask;
  }

  const source = toRect(mask, rect);
  const size = box * 2 + 1;
  const rows = boxSumAxis(
    Float32Array.from(source.data),
    rect.width,
    rect.height,
    box,
    true,
    { end: rect.x + rect.width === mask.planeWidth, start: rect.x === 0 }
  );

  for (let index = 0; index < rows.length; index += 1) {
    rows[index] /= size;
  }

  const sums = boxSumAxis(rows, rect.width, rect.height, box, false, {
    end: rect.y + rect.height === mask.planeHeight,
    start: rect.y === 0,
  });
  const threshold = 127.5 * size;

  for (let index = 0; index < sums.length; index += 1) {
    source.data[index] = sums[index] >= threshold ? 255 : 0;
  }

  return trimMask(source);
};

/**
 * Selects a soft band `width` px wide centered on the selection edge, as
 * Photoshop's Border does.
 */
export const borderMask = (mask: SelectionMask, width: number) => {
  const outer = expandMask(mask, Math.ceil(width / 2));
  const inner = contractMask(mask, Math.floor(width / 2));
  const ring = combineMasks(outer, inner, "subtract");

  return featherMask(ring, Math.max(1, width / 4));
};

export const modifyMask = (
  mask: SelectionMask,
  command: ModifyCommand,
  amount: number,
  options: ContractOptions = {}
): SelectionMask | null => {
  const { max, min } = MODIFY_LIMITS[command];
  const value = Math.min(max, Math.max(min, amount));

  switch (command) {
    case "border":
      return borderMask(mask, value);
    case "contract":
      return contractMask(mask, value, options);
    case "expand":
      return expandMask(mask, value);
    case "feather":
      return featherMask(mask, value);
    case "smooth":
      return smoothMask(mask, value);
  }
};

const growRect = (rect: Readonly<RasterRect>, by: number): RasterRect => ({
  height: rect.height + by * 2,
  width: rect.width + by * 2,
  x: rect.x - by,
  y: rect.y - by,
});

const planeRect = (mask: SelectionMask): RasterRect => ({
  height: mask.planeHeight,
  width: mask.planeWidth,
  x: 0,
  y: 0,
});

const toRect = (mask: SelectionMask, rect: RasterRect) => {
  const result = createMask(mask.planeWidth, mask.planeHeight, rect);

  copyMask(result, mask);
  return result;
};

const getCoverage = (mask: SelectionMask, x: number, y: number) => {
  const localX = x - mask.rect.x;
  const localY = y - mask.rect.y;

  return localX < 0 ||
    localY < 0 ||
    localX >= mask.rect.width ||
    localY >= mask.rect.height
    ? 0
    : mask.data[localY * mask.rect.width + localX];
};
