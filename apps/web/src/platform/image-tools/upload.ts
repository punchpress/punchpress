import { IMAGE_UPLOAD_LIMIT_BYTES } from "@punchpress/desktop-ipc";
import type { ImageJob } from "./image-job";
import {
  drawSource,
  fitWithin,
  type ImageSource,
  readImageSource,
  scaleSource,
  snapEdges,
  type Size,
} from "./image-source";

const MAX_PIXELS = 25_000_000;
const MAX_EDGE = 16_384;

export const firstUpload = (native: Size): Size => {
  const size = fitWithin(native, MAX_EDGE);
  const scale = Math.sqrt(MAX_PIXELS / (size.width * size.height));
  return scale >= 1
    ? size
    : {
        width: Math.max(1, Math.floor(size.width * scale)),
        height: Math.max(1, Math.floor(size.height * scale)),
      };
};

export const smallerUpload = (size: Size, bytes: number): Size | null => {
  if (bytes <= IMAGE_UPLOAD_LIMIT_BYTES) return null;
  const scale = Math.sqrt(IMAGE_UPLOAD_LIMIT_BYTES / bytes) * 0.95;
  return {
    width: Math.max(1, Math.floor(size.width * scale)),
    height: Math.max(1, Math.floor(size.height * scale)),
  };
};

const encodeAll = (sources: ImageSource[], size: Size) =>
  Promise.all(
    sources.map((source) =>
      drawSource(snapEdges(scaleSource(source, size))).canvas.convertToBlob()
    )
  );

const encodeWithinLimit = async (sources: ImageSource[], native: Size) => {
  let size = firstUpload(native);
  for (;;) {
    const blobs = await encodeAll(sources, size);
    const bytes = blobs.reduce((total, blob) => total + blob.size, 0);
    const next = smallerUpload(size, bytes);
    if (!next) return { blobs, size };
    size = next;
  }
};

export const toBytes = async (blob: Blob) =>
  new Uint8Array(await blob.arrayBuffer());

export const prepareUpload = async (job: ImageJob) => {
  const source = await job.read();
  const { blobs, size } = await encodeWithinLimit([source], source.native);
  return { image: blobs[0], size, source };
};

export type PreparedImage = Awaited<ReturnType<typeof prepareUpload>>;

export const prepareComparison = async (job: ImageJob) => {
  const source = await job.read();
  const node = job.editor.document.images.getCutoutOriginal(job.nodeId);
  const before = node ? await readImageSource(job.editor, node) : null;
  const { blobs, size } = await encodeWithinLimit(
    before ? [source, before] : [source],
    source.native
  );
  source.bitmap.close();
  before?.bitmap.close();
  return { image: blobs[0], original: blobs[1] as Blob | undefined, size };
};

export type PreparedComparison = Awaited<ReturnType<typeof prepareComparison>>;
