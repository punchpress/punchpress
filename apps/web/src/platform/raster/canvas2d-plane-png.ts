import type { RasterSurfaceResolver } from "@punchpress/engine";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";

type PlanePngAccess = Required<
  Pick<RasterSurfaceResolver, "decodePlanePng" | "encodePlanePng">
>;

/** PNG round trips for plane pixels, as Select Subject hosts exchange them. */
export const createCanvas2dPlanePng = (
  capabilities: Canvas2dRasterCapabilities
): PlanePngAccess => ({
  decodePlanePng: async (image) => {
    const url = URL.createObjectURL(image);

    try {
      const decoded = await capabilities.decodeImage(url);
      const { height, width } = decoded as HTMLImageElement;
      const canvas = capabilities.createCanvas(width, height);
      const context = requireCanvas2dContext(canvas);

      context.drawImage(decoded, 0, 0);
      return {
        data: context.getImageData(0, 0, width, height).data,
        height,
        width,
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  },
  encodePlanePng: ({ data, height, width }) => {
    const canvas = capabilities.createCanvas(width, height);
    const context = requireCanvas2dContext(canvas);
    const image = context.createImageData(width, height);

    image.data.set(data);
    context.putImageData(image, 0, 0);

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Could not encode the plane image."));
        }
      }, "image/png");
    });
  },
});
