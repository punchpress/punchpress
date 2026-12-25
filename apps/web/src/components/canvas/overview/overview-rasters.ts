import type { Editor } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { getCanvas2dRasterDisplay } from "../../../platform/raster/canvas2d-raster-display";
import type { OverviewContext } from "./paint-svg-elements";

const images = new WeakMap<ImageNodeDocument, HTMLImageElement>();

export const createOverviewRasters = (
  editor: Editor,
  requestFrame: () => void
) => {
  const runtime = editor.rasterSurface;
  const cleanup: Array<() => void> = [];
  const invalidate = () => {
    if (!rasters.dirty) {
      rasters.dirty = true;
      rasters.dispose();
      requestFrame();
    }
  };

  const rasters = {
    dirty: false,
    pending: false,
    dispose() {
      for (const stop of cleanup) {
        stop();
      }
      cleanup.length = 0;
    },
    draw(ctx: OverviewContext, node: ImageNodeDocument) {
      const resident = runtime?.getPresentation?.(node.id);
      const stopPixels = runtime?.subscribePresentation?.(node.id, invalidate);
      const stopSwap = runtime?.subscribe?.(() => {
        if (runtime.getPresentation?.(node.id) !== resident) {
          invalidate();
        }
      });
      if (stopPixels) cleanup.push(stopPixels);
      if (stopSwap) cleanup.push(stopSwap);

      const source = resident?.canvas ?? getImage(node);
      if (!source) {
        return;
      }

      if (source instanceof HTMLImageElement && !source.complete) {
        rasters.pending = true;
        for (const event of ["load", "error"]) {
          source.addEventListener(event, invalidate);
          cleanup.push(() => source.removeEventListener(event, invalidate));
        }
        return;
      }
      if (source instanceof HTMLImageElement && !source.naturalWidth) {
        return;
      }

      const base = {
        height: node.baseHeight ?? node.height,
        width: node.baseWidth ?? node.width,
        x: node.baseX ?? 0,
        y: node.baseY ?? 0,
      };
      const display = resident
        ? getCanvas2dRasterDisplay(resident, base)
        : base;
      ctx.beginPath();
      ctx.rect(0, 0, node.width, node.height);
      ctx.clip();
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        source,
        display.x,
        display.y,
        display.width,
        display.height
      );
    },
  };
  return rasters;
};

const getImage = (node: ImageNodeDocument) => {
  if (!node.src) {
    return null;
  }
  let image = images.get(node);
  if (!image) {
    image = new Image();
    image.src = node.src;
    images.set(node, image);
  }
  return image;
};
