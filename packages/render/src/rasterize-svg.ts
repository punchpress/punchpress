export interface RasterizeSvgOptions {
  // Painted under the SVG; formats without alpha need one.
  fill?: string | null;
  height: number;
  mimeType: "image/jpeg" | "image/png";
  quality?: number;
  svg: string;
  width: number;
}

// SVG → pixels in a browser: Punch Press's one rasterizer, shared by the
// app's Export and the headless renderer (tldraw `getSvgAsImage`). Drawing
// at the target size rasterizes vectors at that size instead of upscaling.
// Self-contained so the headless renderer can inject it into a page.
export const rasterizeSvg = async (options: RasterizeSvgOptions) => {
  const { fill = null, height, mimeType, quality = 0.92, svg, width } = options;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));

  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { colorSpace: "srgb" });

    if (!context) {
      throw new Error("Could not create an image canvas.");
    }

    if (fill) {
      context.fillStyle = fill;
      context.fillRect(0, 0, width, height);
    }

    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
            return;
          }

          reject(new Error(`Could not encode ${width}×${height} pixels.`));
        },
        mimeType,
        quality
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
};
