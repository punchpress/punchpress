const DATA_URI = /^data:([^;,]*)((?:;[^;,]*)*),/i;
const WHITESPACE = /\s+/g;

export type SniffedImage =
  | {
      height: number;
      kind: "raster";
      mimeType: "image/jpeg" | "image/png";
      width: number;
    }
  | { format: string; kind: "unsupported" };

// Splits a data URI into its declared type and decoded bytes. Only base64
// payloads carry raster layers; anything else returns null bytes.
export const decodeDataUri = (href: string) => {
  const header = href.match(DATA_URI);

  if (!header) {
    return null;
  }

  const declared = header[1].toLowerCase() || "text/plain";
  const isBase64 = header[2].toLowerCase().includes(";base64");
  const payload = href.slice(header[0].length).replace(WHITESPACE, "");

  return {
    bytes: isBase64 ? decodeBase64(payload) : null,
    declared,
    payload,
  };
};

// The header wins over the declared type: PNG and JPEG are read for their
// pixel size, every other format is named for the report.
export const sniffImage = (
  bytes: Uint8Array,
  declared: string
): SniffedImage => {
  const image = readRasterSize(bytes);

  if (image && !(image.width > 0 && image.height > 0)) {
    return { format: image.mimeType, kind: "unsupported" };
  }

  if (image) {
    return image;
  }

  if (
    bytes.length > 12 &&
    readAscii(bytes, 0, 4) === "RIFF" &&
    readAscii(bytes, 8, 4) === "WEBP"
  ) {
    return { format: "image/webp", kind: "unsupported" };
  }

  return { format: declared, kind: "unsupported" };
};

const readRasterSize = (bytes: Uint8Array) => {
  if (isPng(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return {
      height: view.getUint32(20),
      kind: "raster" as const,
      mimeType: "image/png" as const,
      width: view.getUint32(16),
    };
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const size = readJpegSize(bytes);

    if (size) {
      return {
        ...size,
        kind: "raster" as const,
        mimeType: "image/jpeg" as const,
      };
    }
  }

  return null;
};

export const hashBytes = async (bytes: Uint8Array) => {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", bytes as BufferSource)
  );
  let hex = "";

  for (const byte of digest.subarray(0, 16)) {
    hex += byte.toString(16).padStart(2, "0");
  }

  return hex;
};

const decodeBase64 = (payload: string): Uint8Array | null => {
  const fromBase64 = (
    Uint8Array as unknown as { fromBase64?: (value: string) => Uint8Array }
  ).fromBase64;

  try {
    if (fromBase64) {
      return fromBase64.call(Uint8Array, payload);
    }

    const binary = atob(payload);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
};

const isPng = (bytes: Uint8Array) =>
  bytes.length >= 24 &&
  bytes[0] === 0x89 &&
  readAscii(bytes, 1, 3) === "PNG" &&
  readAscii(bytes, 12, 4) === "IHDR";

const readAscii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

// Walks JPEG segments to the first start-of-frame marker. Any number of
// 0xFF fill bytes may precede a marker, and standalone markers (TEM, RSTn)
// carry no length; end-of-image ends the search.
const readJpegSize = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    const marker = bytes[offset + 1];

    if (marker === 0xff) {
      offset += 1;
      continue;
    }

    if (marker === 0xd9) {
      return null;
    }

    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }

    if (offset + 9 >= bytes.length) {
      return null;
    }

    const isFrame =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;

    if (isFrame) {
      return {
        height: view.getUint16(offset + 5),
        width: view.getUint16(offset + 7),
      };
    }

    offset += 2 + view.getUint16(offset + 2);
  }

  return null;
};
