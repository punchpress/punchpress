import type {
  RasterPlaneMask,
  RasterSurfaceResolver,
} from "@punchpress/engine";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";

type PngCodec = Required<
  Pick<RasterSurfaceResolver, "decodePng" | "encodeMaskPng" | "encodePng">
>;

/** PNG encode/decode for Pixel Selection masks, channels, and AI edits. */
export const createCanvas2dPngCodec = (
  capabilities: Canvas2dRasterCapabilities
): PngCodec => ({
  decodePng: async (src) => {
    const url = typeof src === "string" ? src : URL.createObjectURL(src);

    try {
      const image = await capabilities.decodeImage(url);
      const width = getSourceSize(image, "width");
      const height = getSourceSize(image, "height");
      const canvas = capabilities.createCanvas(width, height);
      const context = requireCanvas2dContext(canvas);

      context.drawImage(image, 0, 0);
      return {
        data: context.getImageData(0, 0, width, height).data,
        height,
        width,
      };
    } catch {
      return null;
    } finally {
      if (typeof src !== "string") {
        URL.revokeObjectURL(url);
      }
    }
  },
  encodePng: (pixels) => {
    const canvas = capabilities.createCanvas(pixels.width, pixels.height);
    const context = requireCanvas2dContext(canvas);
    const image = context.createImageData(pixels.width, pixels.height);

    image.data.set(pixels.data);
    context.putImageData(image, 0, 0);
    return toBlob(canvas);
  },
  encodeMaskPng: (mask) => {
    const canvas = capabilities.createCanvas(mask.planeWidth, mask.planeHeight);
    const context = requireCanvas2dContext(canvas);
    const image = context.createImageData(mask.planeWidth, mask.planeHeight);

    for (let index = 0; index < image.data.length; index += 4) {
      image.data[index + 3] = 255;
    }

    forEachMaskPixel(mask, (x, y, value) => {
      const offset = (y * mask.planeWidth + x) * 4;

      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
    });
    context.putImageData(image, 0, 0);
    return toBlob(canvas);
  },
});

const forEachMaskPixel = (
  mask: RasterPlaneMask,
  visit: (x: number, y: number, value: number) => void
) => {
  const { rect } = mask;

  for (let row = 0; row < rect.height; row += 1) {
    for (let column = 0; column < rect.width; column += 1) {
      visit(
        rect.x + column,
        rect.y + row,
        mask.data[row * rect.width + column]
      );
    }
  }
};

const getSourceSize = (image: CanvasImageSource, axis: "height" | "width") => {
  const natural =
    axis === "width"
      ? (image as HTMLImageElement).naturalWidth
      : (image as HTMLImageElement).naturalHeight;

  return Math.max(
    1,
    natural || Number((image as { height?: number; width?: number })[axis]) || 1
  );
};

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Could not encode a PNG."));
      }
    }, "image/png");
  });
