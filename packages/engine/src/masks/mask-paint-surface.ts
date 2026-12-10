import type {
  RasterDab,
  RasterRect,
  RasterStrokeContext,
  RasterSurface,
  RasterSurfaceSession,
} from "../raster/contracts";
import {
  getBrushDabRenderBounds,
  getRasterDabCoverageAtPoint,
} from "../tools/brush-mask";
import type { MaskPlane } from "./mask-plane";
import type { MaskSurfaces } from "./mask-surfaces";

const TILE_SIZE = 64;
const HEX_COLOR = /^#?([0-9a-f]{6})$/i;

interface StrokeTile {
  before: Uint8ClampedArray;
  coverage: Float32Array;
  height: number;
  width: number;
  x: number;
  y: number;
}

// Brush and Eraser on a layer mask, with Photoshop semantics: a stroke moves
// mask values toward the brush's gray instead of only adding. Dabs build up
// stroke coverage C (each at its flow); every pixel the stroke touches is
// lerp(before, gray, min(C, opacity)) from the value it had when the stroke
// began, so Opacity caps the stroke and each pixel rounds once.
export const createMaskPaintSurface = (
  nodeId: string,
  plane: MaskPlane,
  surfaces: MaskSurfaces
): RasterSurface => ({
  beginStroke: (context) => beginMaskStroke(nodeId, plane, surfaces, context),
});

// Eraser paints white: Punch Press has no background swatch, and white is
// Photoshop's default background (reveal).
export const getMaskPaintValue = (context: Readonly<RasterStrokeContext>) =>
  context.operation === "erase" ? 255 : getLuminance(context.settings.color);

const beginMaskStroke = (
  nodeId: string,
  plane: MaskPlane,
  surfaces: MaskSurfaces,
  context: Readonly<RasterStrokeContext>
): RasterSurfaceSession => {
  const { bounds, data } = plane;
  const value = getMaskPaintValue(context);
  const cap = Math.min(1, Math.max(0, context.settings.opacity ?? 1));
  const tiles = new Map<number, StrokeTile>();
  const columns = Math.ceil(bounds.width / TILE_SIZE);
  let dirty: RasterRect | null = null;

  const getTile = (x: number, y: number) => {
    const key = Math.floor(y / TILE_SIZE) * columns + Math.floor(x / TILE_SIZE);
    let tile = tiles.get(key);

    if (!tile) {
      const tileX = x - (x % TILE_SIZE);
      const tileY = y - (y % TILE_SIZE);
      const rect = {
        height: Math.min(TILE_SIZE, bounds.height - tileY),
        width: Math.min(TILE_SIZE, bounds.width - tileX),
        x: tileX,
        y: tileY,
      };

      tile = {
        ...rect,
        before: readRect(data, bounds.width, rect),
        coverage: new Float32Array(rect.width * rect.height),
      };
      tiles.set(key, tile);
    }

    return tile;
  };

  const writeTiles = (pick: (tile: StrokeTile) => Uint8ClampedArray) => {
    for (const tile of tiles.values()) {
      writeRect(data, bounds.width, tile, pick(tile));
    }
  };

  const restoreBefore = (copy: Uint8ClampedArray) => {
    for (const tile of tiles.values()) {
      writeRect(copy, bounds.width, tile, tile.before);
    }
  };

  surfaces.setPendingRestore(plane, restoreBefore);

  const paintDab = (dab: RasterDab): RasterRect | null => {
    const reach = getBrushDabRenderBounds(dab);
    const minX = Math.max(0, reach.minX - bounds.x);
    const minY = Math.max(0, reach.minY - bounds.y);
    const maxX = Math.min(bounds.width, reach.maxX - bounds.x);
    const maxY = Math.min(bounds.height, reach.maxY - bounds.y);
    const flow = dab.flow ?? 1;
    let painted = false;

    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        const dabCoverage =
          getRasterDabCoverageAtPoint(dab, {
            x: bounds.x + x + 0.5,
            y: bounds.y + y + 0.5,
          }) * flow;

        if (dabCoverage <= 0) {
          continue;
        }

        const tile = getTile(x, y);
        const index = (y - tile.y) * tile.width + x - tile.x;
        const coverage =
          tile.coverage[index] + dabCoverage * (1 - tile.coverage[index]);
        const before = tile.before[index];

        tile.coverage[index] = coverage;
        data[y * bounds.width + x] =
          before + (value - before) * Math.min(coverage, cap);
        painted = true;
      }
    }

    if (!painted) {
      return null;
    }

    const rect = { height: maxY - minY, width: maxX - minX, x: minX, y: minY };
    dirty = unionRect(dirty, rect);
    return rect;
  };

  return {
    applyDabs: (dabs) => {
      let painted: RasterRect | null = null;

      for (const dab of dabs) {
        const rect = paintDab(dab);
        painted = rect ? unionRect(painted, rect) : painted;
      }

      if (painted) {
        surfaces.markEdited(nodeId, plane, painted);
      }
    },
    cancel: () => {
      writeTiles((tile) => tile.before);
      surfaces.setPendingRestore(plane, null);
      surfaces.markEdited(nodeId, plane);
    },
    commit: () => {
      surfaces.setPendingRestore(plane, null);

      if (!dirty) {
        return { dirtyRegion: null, targetId: context.target.id };
      }

      const after = new Map(
        [...tiles.values()].map((tile) => [
          tile,
          readRect(data, bounds.width, tile),
        ])
      );
      const apply = (pick: (tile: StrokeTile) => Uint8ClampedArray) => () => {
        writeTiles(pick);
        surfaces.markEdited(nodeId, plane);
      };

      return {
        dirtyRegion: dirty,
        patch: {
          redo: apply((tile) => after.get(tile) as Uint8ClampedArray),
          undo: apply((tile) => tile.before),
        },
        targetId: context.target.id,
      };
    },
  };
};

const readRect = (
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

const writeRect = (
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

const unionRect = (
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

// Rec. 601 luma of a `#RRGGBB` brush color, 0..255.
const getLuminance = (color: string) => {
  const hex = HEX_COLOR.exec(color.trim())?.[1];

  if (!hex) {
    return 0;
  }

  const channel = (offset: number) =>
    Number.parseInt(hex.slice(offset, offset + 2), 16);

  return Math.round(
    0.299 * channel(0) + 0.587 * channel(2) + 0.114 * channel(4)
  );
};
