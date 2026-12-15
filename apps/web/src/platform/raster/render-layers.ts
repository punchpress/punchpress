import type { RasterSurfaceResolver } from "@punchpress/engine";
export const renderLayers: NonNullable<
  RasterSurfaceResolver["renderLayers"]
> = async ({ alpha, mask, matrix, rect, svg }) => {
  if (
    rect.width > 16384 ||
    rect.height > 16384 ||
    rect.width * rect.height > 100000000
  )
    throw new Error("Raster exceeds the layer size limit.");
  const canvas = document.createElement("canvas");
  canvas.width = rect.width;
  canvas.height = rect.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create layer");
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    image.src = url;
    await image.decode();
    if (matrix) context.setTransform(matrix);
    context.drawImage(image, 0, 0);
    context.resetTransform();
  } finally {
    URL.revokeObjectURL(url);
  }
  if (alpha) {
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const data = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0; i < data.length; i++) data[i] = rgba[i * 4 + 3];
    return { data, src: "" };
  }
  if (mask) {
    const { x, y, width, height } = mask.rect;
    const pixels = context.getImageData(x, y, width, height);
    for (let i = 0; i < mask.data.length; i++)
      pixels.data[i * 4 + 3] *= mask.data[i] / 255;
    canvas.width = width;
    canvas.height = height;
    context.putImageData(pixels, 0, 0);
  }
  return { src: canvas.toDataURL() };
};
export const copyMerged = async (src: Promise<string>) => {
  const png = src.then(async (url) => (await fetch(url)).blob());
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
};
