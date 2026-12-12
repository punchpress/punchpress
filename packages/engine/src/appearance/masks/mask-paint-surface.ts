import { parseColor, toRgb } from "@punchpress/punch-schema";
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
import type { MaskPlane } from "./mask-plane";
import type { MaskSurfaces } from "./mask-surfaces";

const TILE_SIZE = 64;
const MIN_SOFT_PEAK_COVERAGE = 0.08;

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

// The pixels a stroke paints. `resolve` returns the plane, allocating it the
// first time a dab lands inside `bounds`, so a stroke that never reaches the
// mask allocates nothing.
export interface MaskPaintTarget {
  bounds: RasterRect;
  resolve: () => MaskPlane;
}

// Brush and Eraser on a layer mask, with Photoshop semantics: a stroke moves
// mask values toward the brush's gray instead of only adding. Dabs build up
// stroke coverage C (each at its flow); every pixel the stroke touches is
// lerp(before, gray, C · opacity) from the value it had when the stroke
// began, so Opacity caps the stroke, soft edges keep their falloff, and each
// pixel rounds once.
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

// Undo keeps only each touched tile's bytes before and after; built outside
// the stroke's scope so the closures cannot pin its coverage buffers.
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

interface DabKernel {
  cos: number;
  hardness: number;
  limit: number;
  peak: number;
  radius: number;
  scaleX: number;
  scaleY: number;
  sin: number;
}

// Round tips inline the brush falloff (tools/brush-mask) so the pixel loop
// makes no calls; sampled tips return null and use the shared sampler.
const getDabKernel = (dab: RasterDab): DabKernel | null => {
  const radiusX = dab.size / 2;
  const radiusY = (dab.size * dab.roundness) / 2;

  if (dab.tip.kind !== "round" || !(radiusX > 0 && radiusY > 0)) {
    return null;
  }

  const angle = (-dab.angle * Math.PI) / 180;
  const hardness = Math.min(1, Math.max(0, dab.hardness));
  const radius = Math.min(radiusX, radiusY);

  return {
    cos: Math.cos(angle),
    hardness,
    limit: hardness >= 1 ? ((radius + 0.5) / radius) ** 2 : 1,
    peak:
      MIN_SOFT_PEAK_COVERAGE +
      (1 - MIN_SOFT_PEAK_COVERAGE) * (1 - (1 - hardness) ** 4),
    radius,
    scaleX: 1 / radiusX,
    scaleY: 1 / radiusY,
    sin: Math.sin(angle),
  };
};

const sampleKernel = (kernel: DabKernel, dx: number, dy: number) => {
  const nx = (dx * kernel.cos - dy * kernel.sin) * kernel.scaleX;
  const ny = (dx * kernel.sin + dy * kernel.cos) * kernel.scaleY;
  const distanceSquared = nx * nx + ny * ny;

  if (distanceSquared >= kernel.limit) {
    return 0;
  }

  const distance = Math.sqrt(distanceSquared);

  if (kernel.hardness >= 1) {
    const edge = kernel.radius + 0.5 - distance * kernel.radius;
    return edge > 1 ? 1 : edge;
  }

  if (distance <= kernel.hardness) {
    return kernel.peak;
  }

  const t = (distance - kernel.hardness) / (1 - kernel.hardness);
  return (1 - t * t * (3 - 2 * t)) * kernel.peak;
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

// Rec. 601 luma of the brush color, 0..255; unparseable colors paint black.
const getLuminance = (color: string) => {
  const parsed = parseColor(color);

  if (!parsed) {
    return 0;
  }

  const { b, g, r } = toRgb(parsed.color);
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
};
