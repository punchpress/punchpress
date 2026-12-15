export interface RasterizeSvgOptions {
  colorSpace?: PredefinedColorSpace;
  fill?: string | null;
  height: number;
  mimeType: "image/jpeg" | "image/png";
  quality?: number;
  resampling?: "auto" | "smooth" | "pixelated";
  svg: string;
  width: number;
}

export const rasterizeSvg = async (options: RasterizeSvgOptions) => {
  const {
    colorSpace = "srgb",
    fill = null,
    height,
    mimeType,
    quality = 0.92,
    resampling = "auto",
    svg,
    width,
  } = options;

  const createContext = (pixelWidth: number, pixelHeight: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const context = canvas.getContext("2d", { colorSpace });

    if (!context) {
      throw new Error("Could not create an image canvas.");
    }
    if (
      colorSpace === "display-p3" &&
      context.getContextAttributes?.().colorSpace !== colorSpace
    ) {
      throw new Error("This browser does not support Display P3 export.");
    }

    return context;
  };

  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  let outputCanvas: HTMLCanvasElement | null = null;
  let nativeCanvas: HTMLCanvasElement | null = null;

  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const context = createContext(width, height);
    outputCanvas = context.canvas;

    if (fill) {
      context.fillStyle = fill;
      context.fillRect(0, 0, width, height);
    }

    const sourceWidth = image.naturalWidth;
    const sourceHeight = image.naturalHeight;
    let source: CanvasImageSource = image;
    if (
      resampling !== "auto" &&
      sourceWidth > 0 &&
      sourceHeight > 0 &&
      (sourceWidth !== width || sourceHeight !== height)
    ) {
      const native = createContext(sourceWidth, sourceHeight);
      nativeCanvas = native.canvas;
      native.drawImage(image, 0, 0, sourceWidth, sourceHeight);
      source = native.canvas;
    }

    context.imageSmoothingEnabled = resampling !== "pixelated";
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, width, height);

    if (nativeCanvas) {
      nativeCanvas.width = 0;
      nativeCanvas.height = 0;
      nativeCanvas = null;
    }

    return await new Promise<Blob>((resolve, reject) => {
      context.canvas.toBlob(
        (blob) => {
          if (blob?.type === mimeType) {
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
    if (nativeCanvas) {
      nativeCanvas.width = 0;
      nativeCanvas.height = 0;
    }
    if (outputCanvas) {
      outputCanvas.width = 0;
      outputCanvas.height = 0;
    }
    URL.revokeObjectURL(url);
  }
};
