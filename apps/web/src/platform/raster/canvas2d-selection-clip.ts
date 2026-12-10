import {
  invertMatrix,
  multiplyMatrix,
  type RasterDirtyRegion,
  type RasterStrokeContext,
} from "@punchpress/engine";
import {
  getPixelRegion,
  getSurfaceToPixels,
  intersect,
} from "./canvas2d-pixel-rect";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import {
  createCoverageCanvas,
  isCanvasFullySelected,
} from "./canvas2d-selection-coverage";

/**
 * Brush and Eraser under a Pixel Selection. Dabs paint an unclipped copy
 * of the Canvas; each touched pixel then becomes
 * `painted * coverage + before * (1 - coverage)`, so unselected pixels keep
 * their exact bytes and feathered edges take partial paint. Copies live in
 * tiles allocated where the stroke reaches, never across the whole Canvas.
 */
export interface Canvas2dSelectionClip {
  paint: (
    region: RasterDirtyRegion,
    painter: (context: CanvasRenderingContext2D) => void
  ) => void;
  /** Canvas px the selection can reach; null when it misses the Canvas. */
  region: RasterDirtyRegion | null;
  /** Frees the tiles; the stroke is over. */
  release: () => void;
}

interface ClipTile {
  /** Selection coverage as alpha. */
  coverage: HTMLCanvasElement;
  /** The Canvas before the stroke, times (1 - coverage). */
  kept: HTMLCanvasElement;
  /** The Canvas before the stroke, with every dab painted unclipped. */
  layer: HTMLCanvasElement;
  rect: RasterDirtyRegion;
}

const TILE_SIZE = 256;

export const createCanvas2dSelectionClip = ({
  canvas,
  capabilities,
  strokeContext,
}: {
  canvas: HTMLCanvasElement;
  capabilities: Canvas2dRasterCapabilities;
  strokeContext: Readonly<RasterStrokeContext>;
}): Canvas2dSelectionClip | null => {
  const { selection, target } = strokeContext;

  if (!selection) {
    return null;
  }

  const planeToPixels = multiplyMatrix(
    getSurfaceToPixels(target.pixelSize, target.bounds),
    selection.planeToSurface
  );
  const pixelsToPlane = invertMatrix(planeToPixels);
  const roi = pixelsToPlane
    ? getPixelRegion(planeToPixels, selection.mask.rect, canvas)
    : null;

  if (!(roi && pixelsToPlane)) {
    return { paint: () => undefined, region: null, release: () => undefined };
  }

  if (isCanvasFullySelected(selection.mask, pixelsToPlane, canvas)) {
    return null;
  }

  const context = requireCanvas2dContext(canvas);
  const tiles = new Map<number, ClipTile>();
  let scratch: HTMLCanvasElement | null = null;

  const createTile = (rect: RasterDirtyRegion): ClipTile => {
    const layer = capabilities.createCanvas(rect.width, rect.height);
    const kept = capabilities.createCanvas(rect.width, rect.height);
    const keptContext = requireCanvas2dContext(kept);
    const coverage = createCoverageCanvas(
      capabilities,
      selection.mask,
      planeToPixels,
      rect
    );

    requireCanvas2dContext(layer).drawImage(
      canvas,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      rect.width,
      rect.height
    );
    keptContext.drawImage(layer, 0, 0);
    keptContext.globalCompositeOperation = "destination-out";
    keptContext.drawImage(coverage, 0, 0);
    return { coverage, kept, layer, rect };
  };

  // Writes `painted * coverage + kept` over `part` of the Canvas.
  const compose = (tile: ClipTile, part: RasterDirtyRegion) => {
    scratch ??= capabilities.createCanvas(TILE_SIZE, TILE_SIZE);
    const scratchContext = requireCanvas2dContext(scratch);
    const x = part.x - tile.rect.x;
    const y = part.y - tile.rect.y;
    const { height, width } = part;

    scratchContext.globalCompositeOperation = "copy";
    scratchContext.drawImage(
      tile.layer,
      x,
      y,
      width,
      height,
      0,
      0,
      width,
      height
    );
    scratchContext.globalCompositeOperation = "destination-in";
    scratchContext.drawImage(
      tile.coverage,
      x,
      y,
      width,
      height,
      0,
      0,
      width,
      height
    );

    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(part.x, part.y, width, height);
    context.drawImage(
      tile.kept,
      x,
      y,
      width,
      height,
      part.x,
      part.y,
      width,
      height
    );
    context.globalCompositeOperation = "lighter";
    context.drawImage(
      scratch,
      0,
      0,
      width,
      height,
      part.x,
      part.y,
      width,
      height
    );
    context.restore();
  };

  return {
    paint: (region, painter) => {
      const area = intersect(region, roi);

      if (!area) {
        return;
      }

      for (const cell of getTileCells(area)) {
        const rect = intersect(cell.rect, roi) as RasterDirtyRegion;
        let tile = tiles.get(cell.key);

        if (!tile) {
          tile = createTile(rect);
          tiles.set(cell.key, tile);
        }

        const layerContext = requireCanvas2dContext(tile.layer);

        layerContext.save();
        layerContext.setTransform(1, 0, 0, 1, -rect.x, -rect.y);
        painter(layerContext);
        layerContext.restore();
        compose(tile, intersect(area, rect) as RasterDirtyRegion);
      }
    },
    region: roi,
    release: () => {
      for (const tile of tiles.values()) {
        for (const tileCanvas of [tile.coverage, tile.kept, tile.layer]) {
          tileCanvas.width = 0;
          tileCanvas.height = 0;
        }
      }
      tiles.clear();
      scratch = null;
    },
  };
};

const getTileCells = (area: RasterDirtyRegion) => {
  const cells: { key: number; rect: RasterDirtyRegion }[] = [];
  const lastColumn = Math.floor((area.x + area.width - 1) / TILE_SIZE);
  const lastRow = Math.floor((area.y + area.height - 1) / TILE_SIZE);

  for (let row = Math.floor(area.y / TILE_SIZE); row <= lastRow; row += 1) {
    for (
      let column = Math.floor(area.x / TILE_SIZE);
      column <= lastColumn;
      column += 1
    ) {
      cells.push({
        key: row * 65_536 + column,
        rect: {
          height: TILE_SIZE,
          width: TILE_SIZE,
          x: column * TILE_SIZE,
          y: row * TILE_SIZE,
        },
      });
    }
  }

  return cells;
};
