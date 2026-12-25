import { AssetRecordType } from "@punchpress/punch-schema";
import { toBase64 } from "../base64";
import type { ImageSourceInput } from "./op-schema";
import { AgentOpError } from "./working-copy";

export interface LoadedImage {
  dataUrl: string;
  height: number;
  mimeType: "image/jpeg" | "image/png";
  width: number;
}

export type FetchImage = (
  url: string
) => Promise<{ bytes: Uint8Array; mimeType?: string }>;

export type ReadImageFile = (path: string) => Promise<Uint8Array>;

const MAX_EDGE = 16_384;
const MAX_PIXELS = 100_000_000;

interface ImageReaders {
  fetchImage: FetchImage;
  readImageFile?: ReadImageFile;
}

export const loadImage = async (
  source: Exclude<ImageSourceInput, { assetId: string }>,
  { fetchImage, readImageFile }: ImageReaders
): Promise<LoadedImage> => {
  const bytes = await readSource(source, { fetchImage, readImageFile });
  const info = readImageInfo(bytes);

  if (!info || info.width === 0 || info.height === 0) {
    throw new AgentOpError(
      "Images must be PNG or JPEG with a size in their header."
    );
  }

  if (
    info.width > MAX_EDGE ||
    info.height > MAX_EDGE ||
    info.width * info.height > MAX_PIXELS
  ) {
    throw new AgentOpError(
      `Image is ${info.width}x${info.height}; the limit is ${MAX_EDGE} px a side and 100 MP.`
    );
  }

  return {
    ...info,
    dataUrl: `data:${info.mimeType};base64,${toBase64(bytes)}`,
  };
};

const readSource = async (
  source: Exclude<ImageSourceInput, { assetId: string }>,
  { fetchImage, readImageFile }: ImageReaders
) => {
  if ("dataUrl" in source) return decodeDataUrl(source.dataUrl);
  if ("url" in source) return (await fetchImage(source.url)).bytes;
  if (readImageFile) return readImageFile(source.path);
  throw new AgentOpError(
    "Only the desktop app can read a local path; use url or dataUrl."
  );
};

export const createImageAsset = (image: LoadedImage, name: string) =>
  AssetRecordType.create({
    id: AssetRecordType.createId(),
    props: {
      h: image.height,
      mimeType: image.mimeType,
      name,
      src: image.dataUrl,
      w: image.width,
    },
    type: "image",
  });

// WARNING: Keep this under CALL_TIMEOUT_MS in agent-tool-bridge.ts, or an edit commits after the agent was told it failed (2026-12).
const FETCH_TIMEOUT_MS = 20_000;
const MAX_BYTES = 64 * 1024 * 1024;

export const fetchImageWithGlobalFetch: FetchImage = async (url) => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }).catch((error) => {
    throw new AgentOpError(
      `Fetching ${url} failed: ${error instanceof Error ? error.message : error}.`
    );
  });

  if (!response.ok) {
    throw new AgentOpError(`Fetching ${url} failed: ${response.status}.`);
  }

  if (Number(response.headers.get("content-length")) > MAX_BYTES) {
    throw new AgentOpError(`${url} is over ${MAX_BYTES / 1024 / 1024} MB.`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());

  if (bytes.byteLength > MAX_BYTES) {
    throw new AgentOpError(`${url} is over ${MAX_BYTES / 1024 / 1024} MB.`);
  }

  return { bytes };
};

const decodeDataUrl = (dataUrl: string) => {
  const comma = dataUrl.indexOf(",");

  if (comma < 0 || !dataUrl.slice(0, comma).endsWith(";base64")) {
    throw new AgentOpError("dataUrl must be base64.");
  }

  return Uint8Array.from(atob(dataUrl.slice(comma + 1)), (char) =>
    char.charCodeAt(0)
  );
};

const readImageInfo = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (bytes.length > 24 && view.getUint32(0) === 0x89504e47) {
    return {
      height: view.getUint32(20),
      mimeType: "image/png" as const,
      width: view.getUint32(16),
    };
  }

  if (bytes.length > 4 && view.getUint16(0) === 0xffd8) {
    let offset = 2;

    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) return null;
      if (bytes[offset + 1] === 0xff) {
        offset += 1;
        continue;
      }
      const marker = view.getUint16(offset);
      if (marker === 0xff01 || (marker >= 0xffd0 && marker <= 0xffd7)) {
        offset += 2;
        continue;
      }
      const length = view.getUint16(offset + 2);
      const isFrame =
        marker >= 0xffc0 &&
        marker <= 0xffcf &&
        ![0xffc4, 0xffc8, 0xffcc].includes(marker);

      if (isFrame) {
        return {
          height: view.getUint16(offset + 5),
          mimeType: "image/jpeg" as const,
          width: view.getUint16(offset + 7),
        };
      }

      offset += 2 + length;
    }
  }

  return null;
};
