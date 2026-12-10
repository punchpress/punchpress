// biome-ignore-all lint/suspicious/noBitwiseOperators: PNG CRC and filters are bitwise by spec
const PNG_SIGNATURE_LENGTH = 8;
const IHDR_CHUNK_LENGTH = 8 + 13 + 4;
const METERS_PER_INCH = 0.0254;

// Adds pHYs (pixels per inch for print tools) and, unless the encoder wrote
// a color profile, sRGB after IHDR. tldraw `PngHelpers.setPhysChunk`.
export const addPngMetadata = (png: Uint8Array, dpi: number) => {
  const insertAt = PNG_SIGNATURE_LENGTH + IHDR_CHUNK_LENGTH;
  const pixelsPerMeter = Math.round(dpi / METERS_PER_INCH);
  const phys = new Uint8Array(9);
  const physView = new DataView(phys.buffer);
  physView.setUint32(0, pixelsPerMeter);
  physView.setUint32(4, pixelsPerMeter);
  phys[8] = 1;

  const chunks = [createChunk("pHYs", phys)];

  if (!(hasChunk(png, "sRGB") || hasChunk(png, "iCCP"))) {
    chunks.push(createChunk("sRGB", new Uint8Array([0])));
  }

  const kept = withoutChunk(png, "pHYs");

  return concat([
    kept.subarray(0, insertAt),
    ...chunks,
    kept.subarray(insertAt),
  ]);
};

const createChunk = (type: string, data: Uint8Array) => {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode(type), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
};

const readChunks = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const chunks: Array<{ end: number; start: number; type: string }> = [];
  let offset = PNG_SIGNATURE_LENGTH;

  while (offset < png.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    chunks.push({ end: offset + 12 + length, start: offset, type });
    offset += 12 + length;
  }

  return chunks;
};

const hasChunk = (png: Uint8Array, type: string) => {
  return readChunks(png).some((chunk) => chunk.type === type);
};

const withoutChunk = (png: Uint8Array, type: string) => {
  const chunks = readChunks(png);

  if (!chunks.some((chunk) => chunk.type === type)) {
    return png;
  }

  return concat([
    png.subarray(0, PNG_SIGNATURE_LENGTH),
    ...chunks
      .filter((chunk) => chunk.type !== type)
      .map((chunk) => png.subarray(chunk.start, chunk.end)),
  ]);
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
