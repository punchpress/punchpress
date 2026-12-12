import { convertIndexedToRgb, decode, encode } from "fast-png";
import type { MaskPlane } from "./mask-plane";

const PNG_DATA_URL = /^data:image\/png;base64,/;

export interface RgbaPixels {
  data: Uint8ClampedArray;
  height: number;
  width: number;
}

// Straight (unpremultiplied) RGBA from a PNG data URL, decoded in JS so RGB
// under fully transparent pixels survives; Canvas2D premultiplies it away.
export const decodePngDataUrl = (
  src: string | undefined
): RgbaPixels | null => {
  if (!(src && PNG_DATA_URL.test(src))) {
    return null;
  }

  try {
    return toRgba(decode(fromBase64(src.slice(src.indexOf(",") + 1))));
  } catch {
    return null;
  }
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Straight RGBA from PNG file bytes, or null when the bytes are not a PNG.
export const decodePngBytes = (bytes: Uint8Array): RgbaPixels | null => {
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    return null;
  }

  try {
    return toRgba(decode(bytes));
  } catch {
    return null;
  }
};

export const encodePngDataUrl = ({ data, height, width }: RgbaPixels) =>
  `data:image/png;base64,${toBase64(
    encode({ channels: 4, data, depth: 8, height, width })
  )}`;

// Alpha-coded mask PNG (gray 0, alpha = mask value).
export const encodeMaskPng = ({ bounds, data }: MaskPlane) => {
  const pixels = new Uint8ClampedArray(data.length * 2);

  for (let index = 0; index < data.length; index += 1) {
    pixels[index * 2 + 1] = data[index];
  }

  return `data:image/png;base64,${toBase64(
    encode({
      channels: 2,
      data: pixels,
      depth: 8,
      height: bounds.height,
      width: bounds.width,
    })
  )}`;
};

export const getAlphaChannel = ({ data, height, width }: RgbaPixels) => {
  const alpha = new Uint8ClampedArray(width * height);

  for (let index = 0; index < alpha.length; index += 1) {
    alpha[index] = data[index * 4 + 3];
  }

  return { data: alpha, height, width };
};

const toRgba = (png: ReturnType<typeof decode>): RgbaPixels => {
  const { height, width } = png;
  const channels = png.palette ? png.palette[0].length : png.channels;
  const source = png.palette ? convertIndexedToRgb(png) : png.data;
  const scale = png.depth === 16 && !png.palette ? 257 : 1;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const read = (channel: number) =>
      Math.round(source[pixel * channels + channel] / scale);
    const gray = channels <= 2;

    data[pixel * 4] = read(0);
    data[pixel * 4 + 1] = gray ? read(0) : read(1);
    data[pixel * 4 + 2] = gray ? read(0) : read(2);
    data[pixel * 4 + 3] = channels % 2 === 0 ? read(channels - 1) : 255;
  }

  return { data, height, width };
};

const fromBase64 = (base64: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

const toBase64 = (bytes: Uint8Array) => {
  const chunkSize = 0x80_00;
  let binary = "";

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize)
    );
  }

  return btoa(binary);
};
