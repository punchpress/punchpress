const isLightInk = (pixels: Uint8ClampedArray) => {
  let ink = 0;
  let brightness = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3] ?? 0;
    ink += alpha;
    brightness +=
      alpha * ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0));
  }
  return ink > 0 && brightness / ink > 3 * 180;
};

const previewCanvas = async (svg: BlobPart, maxSize: number, type: string) => {
  const url = URL.createObjectURL(new Blob([svg], { type }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = maxSize / Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { canvas, ctx };
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const renderSvgPreview = async (
  svg: BlobPart,
  maxSize: number,
  type = "image/svg+xml"
) => {
  const result = await previewCanvas(svg, maxSize, type);
  if (!result) return null;
  const { ctx, canvas } = result;
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  return {
    dark: isLightInk(pixels),
    src: canvas.toDataURL("image/webp", 0.9),
  };
};

export const renderDesignPreview = async (svg: string) => {
  const result = await previewCanvas(svg, 512, "image/svg+xml").catch(
    () => null
  );
  if (!result) return null;
  const blob = await new Promise<Blob | null>((resolve) =>
    result.canvas.toBlob(resolve, "image/png")
  );
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
};
