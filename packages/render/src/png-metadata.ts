const PNG_SIGNATURE_LENGTH = 8;
const IHDR_CHUNK_LENGTH = 8 + 13 + 4;
const METERS_PER_INCH = 0.0254;
const CHUNK_IDAT = 0x49_44_41_54;
const CHUNK_ICCP = 0x69_43_43_50;
const CHUNK_SRGB = 0x73_52_47_42;
const CHUNK_PHYS = 0x70_48_59_73;

export const addPngMetadata = (
  png: Uint8Array,
  dpi: number,
  colorSpace: PredefinedColorSpace = "srgb"
) => {
  const insertAt = PNG_SIGNATURE_LENGTH + IHDR_CHUNK_LENGTH;
  const pixelsPerMeter = Math.round(dpi / METERS_PER_INCH);
  const phys = new Uint8Array(9);
  const physView = new DataView(phys.buffer);
  physView.setUint32(0, pixelsPerMeter);
  physView.setUint32(4, pixelsPerMeter);
  phys[8] = 1;

  const { hasIccProfile, hasSrgb, physRanges } = scanHeaderChunks(png);

  if (colorSpace === "display-p3" && !hasIccProfile) {
    throw new Error("The PNG encoder did not embed a Display P3 profile.");
  }

  const inserted = [createChunk("pHYs", phys)];
  if (!hasIccProfile && !hasSrgb) {
    inserted.push(createChunk("sRGB", new Uint8Array([0])));
  }

  const parts: Uint8Array[] = [png.subarray(0, insertAt), ...inserted];
  let cursor = insertAt;

  for (const range of physRanges) {
    if (range.start > cursor) {
      parts.push(png.subarray(cursor, range.start));
    }
    cursor = Math.max(cursor, range.end);
  }

  if (cursor < png.length) {
    parts.push(png.subarray(cursor));
  }

  return concat(parts);
};

const createChunk = (type: string, data: Uint8Array) => {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
};

const scanHeaderChunks = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const physRanges: Array<{ end: number; start: number }> = [];
  let hasIccProfile = false;
  let hasSrgb = false;
  let offset = PNG_SIGNATURE_LENGTH;

  while (offset + 12 <= png.length) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const end = offset + 12 + length;

    if (type === CHUNK_IDAT) {
      break;
    }

    if (type === CHUNK_ICCP) {
      hasIccProfile = true;
    } else if (type === CHUNK_SRGB) {
      hasSrgb = true;
    } else if (type === CHUNK_PHYS) {
      physRanges.push({ end, start: offset });
    }

    offset = end;
  }

  return { hasIccProfile, hasSrgb, physRanges };
};

const concat = (parts: Uint8Array[]) => {
  const output = new Uint8Array(
    parts.reduce((total, part) => total + part.length, 0)
  );
  let offset = 0;

  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }

  return output;
};

let crcTable: Uint32Array | null = null;

const crc32 = (bytes: Uint8Array) => {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1;
      }
      crcTable[n] = c >>> 0;
    }
  }

  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};
