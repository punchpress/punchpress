import type { Canvas2dRasterCapabilities } from "./canvas2d-raster-capabilities";
import type { Canvas2dRasterPresentation } from "./canvas2d-raster-display";
import type {
  Canvas2dRasterRuntime,
  SurfaceRecord,
} from "./canvas2d-raster-runtime-types";
export const pixelPreview =
  ({
    records,
    previews,
    capabilities,
    notify,
    notifyPresentation,
  }: {
    records: Map<string, SurfaceRecord>;
    previews: Map<string, Canvas2dRasterPresentation>;
    capabilities: Canvas2dRasterCapabilities;
    notify: () => void;
    notifyPresentation: (id: string) => void;
  }): NonNullable<Canvas2dRasterRuntime["previewSurfacePixels"]> =>
  (id, data, extension) => {
    const original = records.get(id)?.presentation;
    if (!data || !original) {
      if (previews.delete(id)) notify();
      return;
    }
    const { width, height } = extension?.pixelSize ?? original.canvas;
    const current = previews.get(id);
    const canvas = current?.canvas ?? capabilities.createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.putImageData(
      new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height),
      0,
      0
    );
    if (!current) {
      previews.set(id, {
        ...original,
        ...extension?.bounds,
        sourceBounds: extension?.sourceBounds ?? original.sourceBounds,
        canvas,
      });
      notify();
    }
    notifyPresentation(id);
  };
