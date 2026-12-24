import type { CutoutImage } from "@punchpress/engine";
import type { ImageJob } from "./image-job";
import { drawSource, scaleSource, type Size, snapEdges } from "./image-source";
import { type PreparedImage, toBytes } from "./upload";

const MAX_EDGE = 16_384;
const MAX_AREA = 100_000_000;
const STRIP_HEIGHT = 1024;

export interface Cutout extends Size {
  image: Blob;
}

export const limitAlpha = (
  pixels: Uint8ClampedArray,
  matte: Uint8ClampedArray
) => {
  for (let i = 3; i < pixels.length; i += 4)
    if (matte[i] < pixels[i]) pixels[i] = matte[i];
};

const isLarger = (native: Size, size: Size) =>
  native.width * native.height > size.width * size.height &&
  Math.max(native.width, native.height) <= MAX_EDGE &&
  native.width * native.height <= MAX_AREA;

const cutAtFullSize = async (
  { source }: PreparedImage,
  matte: ImageBitmap
): Promise<Cutout> => {
  const { width, height } = source.native;
  const target = drawSource(scaleSource(source, source.native));
  for (let y = 0; y < height; y += STRIP_HEIGHT) {
    const rows = Math.min(STRIP_HEIGHT, height - y);
    const strip = drawSource({
      bitmap: matte,
      frame: { x: 0, y: -y, width, height },
      width,
      height: rows,
    });
    const pixels = target.getImageData(0, y, width, rows);
    limitAlpha(pixels.data, strip.getImageData(0, 0, width, rows).data);
    target.putImageData(pixels, 0, y);
  }
  return { height, image: await target.canvas.convertToBlob(), width };
};

const hasTransparency = ({ source, size }: PreparedImage) => {
  const context = drawSource(snapEdges(scaleSource(source, size)));
  for (let y = 0; y < size.height; y += STRIP_HEIGHT) {
    const rows = Math.min(STRIP_HEIGHT, size.height - y);
    const { data } = context.getImageData(0, y, size.width, rows);
    for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  }
  return false;
};

export const requestCutout = async (
  job: ImageJob,
  upload: PreparedImage
): Promise<Cutout> => {
  if (hasTransparency(upload))
    throw new Error(
      "This image already has transparent areas, so its background can’t be removed."
    );
  const reply = await job.send({
    png: await toBytes(upload.image),
    tool: "remove-background",
  });
  if (!("png" in reply)) throw new Error("The service sent no image.");
  const image = new Blob([reply.png as Uint8Array<ArrayBuffer>], {
    type: "image/png",
  });
  const matte = await createImageBitmap(image).catch(() => null);
  if (
    !matte ||
    matte.width !== upload.size.width ||
    matte.height !== upload.size.height
  )
    throw new Error("The service sent an image that doesn’t match. Retry.");
  try {
    return isLarger(upload.source.native, upload.size)
      ? await cutAtFullSize(upload, matte)
      : { ...upload.size, image };
  } finally {
    matte.close();
  }
};

export const toCutoutImage = async ({
  height,
  image,
  width,
}: Cutout): Promise<CutoutImage> => ({
  height,
  src: await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () =>
      reject(new Error("Could not read the result."))
    );
    reader.readAsDataURL(image);
  }),
  width,
});
