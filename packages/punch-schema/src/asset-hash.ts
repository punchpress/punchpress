const DATA_URL_PATTERN = /^data:([^;,]+)(;base64)?,(.*)$/;
const BASE64_CHUNK = 0x80_00;
const textEncoder = new TextEncoder();

export const encodeBase64 = (bytes: Uint8Array): string => {
  const chunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    chunks.push(
      String.fromCharCode(...bytes.subarray(offset, offset + BASE64_CHUNK))
    );
  }

  return btoa(chunks.join(""));
};

export const decodeBase64 = (value: string): Uint8Array => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

export const decodeDataUrl = (
  src: string
): { bytes: Uint8Array; mimeType: string } => {
  const match = DATA_URL_PATTERN.exec(src);

  if (!match) {
    throw new Error("Raster asset source is not a data URL.");
  }

  const mimeType = match[1].toLowerCase();
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || "";

  return {
    bytes: isBase64
      ? decodeBase64(payload)
      : textEncoder.encode(decodeURIComponent(payload)),
    mimeType,
  };
};

export const encodeDataUrl = (bytes: Uint8Array, mimeType: string): string => {
  return `data:${mimeType};base64,${encodeBase64(bytes)}`;
};

export const sha256Hex = async (bytes: Uint8Array): Promise<string> => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", copy));
  let hex = "";

  for (const byte of digest) {
    hex += byte.toString(16).padStart(2, "0");
  }

  return hex;
};

export const getRasterExtension = (mimeType: string): "jpg" | "png" => {
  return mimeType === "image/jpeg" ? "jpg" : "png";
};

export const getMimeTypeForRasterPath = (
  filePath: string
): "image/jpeg" | "image/png" => {
  const lower = filePath.toLowerCase();
  return lower.endsWith(".jpg") || lower.endsWith(".jpeg")
    ? "image/jpeg"
    : "image/png";
};

export const formatAssetRelativePath = (
  sha256: string,
  mimeType: string
): string => {
  return `assets/${sha256}.${getRasterExtension(mimeType)}`;
};

// Detects standalone OpenType (.otf) or TrueType (.ttf) font binaries and
// explicitly rejects TrueType Collections (.ttc / "ttcf") and web fonts.
export const detectStandaloneFontExtension = (
  bytes: Uint8Array
): "otf" | "ttf" | null => {
  if (bytes.length < 4) {
    return null;
  }

  const tag = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);

  if (tag === "ttcf" || tag === "wOFF" || tag === "wOF2") {
    return null;
  }

  if (tag === "OTTO") {
    return "otf";
  }

  if (
    (bytes[0] === 0x00 &&
      bytes[1] === 0x01 &&
      bytes[2] === 0x00 &&
      bytes[3] === 0x00) ||
    tag === "true"
  ) {
    return "ttf";
  }

  return null;
};

export const formatFontRelativePath = (
  sha256: string,
  extension: "otf" | "ttf"
): string => {
  return `fonts/${sha256}.${extension}`;
};
