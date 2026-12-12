import type { HistoryEffect } from "../../history/history-manager";
import type {
  RasterDab,
  RasterRect,
  RasterStrokeContext,
  RasterSurface,
  RasterSurfaceSession,
} from "../../raster/contracts";
import {
  getBrushDabRenderBounds,
  getRasterDabCoverageAtPoint,
} from "../../tools/brush-mask";
import {
  getDabKernel,
  getLuminance,
  readRect,
  sampleKernel,
  unionRect,
  writeRect,
} from "./mask-paint-kernel";
import type { MaskPlane } from "./mask-plane";
import type { MaskSurfaces } from "./mask-surfaces";

const TILE_SIZE = 64;

interface StrokeTile {
  before: Uint8ClampedArray;
  coverage: Float32Array;
  height: number;
  width: number;
  x: number;
  y: number;
}

interface SavedTile {
  after: Uint8ClampedArray;
  before: Uint8ClampedArray;
  rect: RasterRect;
}

export interface MaskPaintTarget {
  bounds: RasterRect;
  resolve: () => MaskPlane;
}

export const createMaskPaintSurface = (
  nodeId: string,
  target: MaskPaintTarget,
  surfaces: MaskSurfaces
): RasterSurface => ({
  beginStroke: (context) => beginMaskStroke(nodeId, target, surfaces, context),
});

const beginMaskStroke = (
  nodeId: string,
  target: MaskPaintTarget,
  surfaces: MaskSurfaces,
  context: Readonly<RasterStrokeContext>
): RasterSurfaceSession => {
  const { bounds } = target;
  const value =
    context.operation === "erase" ? 255 : getLuminance(context.settings.color);
  const cap = Math.min(1, Math.max(0, context.settings.opacity ?? 1));
  const tiles = new Map<number, StrokeTile>();
  const columns = Math.ceil(bounds.width / TILE_SIZE);
  let plane: MaskPlane | null = null;
  let editsAtStart = 0;
  let dirty: RasterRect | null = null;

  const resolvePlane = () => {
    if (!plane) {
      plane = target.resolve();
      editsAtStart = surfaces.getEditCount(plane);
      surfaces.setPendingRestore(plane, (copy) => {
        for (const tile of tiles.values()) {
          writeRect(copy, bounds.width, tile, tile.before);
        }
      });
    }

    return plane;
  };

  const getTile = (data: Uint8ClampedArray, column: number, row: number) => {
    const key = row * columns + column;
    let tile = tiles.get(key);

    if (!tile) {
      const x = column * TILE_SIZE;
      const y = row * TILE_SIZE;
      const rect = {
        height: Math.min(TILE_SIZE, bounds.height - y),
        width: Math.min(TILE_SIZE, bounds.width - x),
        x,
        y,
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

  const paintDab = (dab: RasterDab): RasterRect | null => {
    const reach = getBrushDabRenderBounds(dab);
    const minX = Math.max(0, reach.minX - bounds.x);
    const minY = Math.max(0, reach.minY - bounds.y);
    const maxX = Math.min(bounds.width, reach.maxX - bounds.x);
    const maxY = Math.min(bounds.height, reach.maxY - bounds.y);

    if (minX >= maxX || minY >= maxY) {
      return null;
    }

    const { data } = resolvePlane();
    const kernel = getDabKernel(dab);
    const offsetX = bounds.x + 0.5 - dab.center.x;
    const offsetY = bounds.y + 0.5 - dab.center.y;
    const stride = bounds.width;
    const flow = dab.flow ?? 1;
    let painted = false;

    for (
      let row = Math.floor(minY / TILE_SIZE);
      row * TILE_SIZE < maxY;
      row++
    ) {
      const top = Math.max(minY, row * TILE_SIZE);
      const bottom = Math.min(maxY, row * TILE_SIZE + TILE_SIZE);

      for (
        let column = Math.floor(minX / TILE_SIZE);
        column * TILE_SIZE < maxX;
        column++
      ) {
        const left = Math.max(minX, column * TILE_SIZE);
        const right = Math.min(maxX, column * TILE_SIZE + TILE_SIZE);
        let tile: StrokeTile | null = null;

        for (let y = top; y < bottom; y++) {
          const dy = y + offsetY;

          for (let x = left; x < right; x++) {
            const dx = x + offsetX;
            const dabCoverage =
              (kernel
                ? sampleKernel(kernel, dx, dy)
                : getRasterDabCoverageAtPoint(dab, {
                    x: dab.center.x + dx,
                    y: dab.center.y + dy,
                  })) * flow;

            if (dabCoverage <= 0) {
              continue;
            }

            tile ??= getTile(data, column, row);
            const index = (y - tile.y) * tile.width + x - tile.x;
            const previous = tile.coverage[index];
            const coverage = previous + dabCoverage * (1 - previous);
            const before = tile.before[index];

            tile.coverage[index] = coverage;
            data[y * stride + x] = before + (value - before) * coverage * cap;
            painted = true;
          }
        }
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

      if (plane && painted) {
        surfaces.markEdited(nodeId, plane, painted);
      }
    },
    cancel: () => {
      if (!plane) {
        return;
      }

      for (const tile of tiles.values()) {
        writeRect(plane.data, bounds.width, tile, tile.before);
      }

      surfaces.setPendingRestore(plane, null);
      surfaces.markRestored(nodeId, plane, editsAtStart);
    },
    commit: () => {
      const painted = plane;

      if (painted) {
        surfaces.setPendingRestore(painted, null);
      }

      if (!(painted && dirty)) {
        return { dirtyRegion: null, targetId: context.target.id };
      }

      const saved = [...tiles.values()].map(
        ({ before, height, width, x, y }) => {
          const rect = { height, width, x, y };

          return {
            after: readRect(painted.data, bounds.width, rect),
            before,
            rect,
          };
        }
      );

      return {
        dirtyRegion: dirty,
        patch: createStrokePatch(nodeId, painted, surfaces, saved),
        targetId: context.target.id,
      };
    },
  };
};

const createStrokePatch = (
  nodeId: string,
  plane: MaskPlane,
  surfaces: MaskSurfaces,
  saved: SavedTile[]
): HistoryEffect => {
  const apply = (pick: "after" | "before") => () => {
    for (const tile of saved) {
      writeRect(plane.data, plane.bounds.width, tile.rect, tile[pick]);
    }

    surfaces.markEdited(nodeId, plane);
  };

  return { redo: apply("after"), undo: apply("before") };
};
