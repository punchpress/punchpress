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

export const renderSvgPreview = async (svg: BlobPart, maxSize: number) => {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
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
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return {
      dark: isLightInk(pixels),
      src: canvas.toDataURL("image/webp", 0.9),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};
