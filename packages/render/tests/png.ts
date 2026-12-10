// biome-ignore-all lint/suspicious/noBitwiseOperators: PNG CRC and filters are bitwise by spec
import { deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

export interface RgbaImage {
  data: Uint8Array;
  height: number;
  width: number;
}

export const encodeRgbaPng = ({ data, height, width }: RgbaImage) => {
  const rows = Buffer.alloc((width * 4 + 1) * height);

  for (let y = 0; y < height; y++) {
    rows.set(
      data.subarray(y * width * 4, (y + 1) * width * 4),
      y * (width * 4 + 1) + 1
    );
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);

  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

export const readPngChunks = (png: Uint8Array) => {
  const buffer = Buffer.from(png);
  const chunks: Array<{ data: Buffer; type: string }> = [];

  for (let offset = 8; offset < buffer.length; ) {
    const length = buffer.readUInt32BE(offset);
    chunks.push({
      data: buffer.subarray(offset + 8, offset + 8 + length),
      type: buffer.toString("latin1", offset + 4, offset + 8),
    });
    offset += 12 + length;
  }

  return chunks;
};

// 8-bit RGBA only, which is what Chromium writes for a canvas with alpha.
export const decodeRgbaPng = (png: Uint8Array): RgbaImage => {
  const chunks = readPngChunks(png);
  const header = chunks.find((entry) => entry.type === "IHDR")?.data;

  if (!header) {
    throw new Error("PNG has no IHDR chunk.");
  }

  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);

  if (header[8] !== 8 || header[9] !== 6) {
    throw new Error(
      `Expected 8-bit RGBA, got depth ${header[8]} type ${header[9]}.`
    );
  }

  const raw = inflateSync(
    Buffer.concat(
      chunks.filter((entry) => entry.type === "IDAT").map((entry) => entry.data)
    )
  );
  const stride = width * 4;
  const data = new Uint8Array(stride * height);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));

    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? data[y * stride + x - 4] : 0;
      const up = y > 0 ? data[(y - 1) * stride + x] : 0;
      const upLeft = x >= 4 && y > 0 ? data[(y - 1) * stride + x - 4] : 0;
      data[y * stride + x] =
        (row[x] + predict(filter, left, up, upLeft)) & 0xff;
    }
  }

  return { data, height, width };
};

const predict = (filter: number, left: number, up: number, upLeft: number) => {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return left;
    case 2:
      return up;
    case 3:
      return (left + up) >> 1;
    case 4: {
      const estimate = left + up - upLeft;
      const toLeft = Math.abs(estimate - left);
      const toUp = Math.abs(estimate - up);
      const toUpLeft = Math.abs(estimate - upLeft);
      if (toLeft <= toUp && toLeft <= toUpLeft) {
        return left;
      }
      return toUp <= toUpLeft ? up : upLeft;
    }
    default:
      throw new Error(`Unknown PNG filter ${filter}.`);
  }
};

const chunk = (type: string, data: Buffer) => {
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length, 0);
  output.write(type, 4, "latin1");
  data.copy(output, 8);
  output.writeUInt32BE(
    crc32(output.subarray(4, 8 + data.length)),
    8 + data.length
  );
  return output;
};

const crc32 = (bytes: Uint8Array) => {
  let crc = 0xff_ff_ff_ff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) {
      crc = crc & 1 ? 0xed_b8_83_20 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xff_ff_ff_ff) >>> 0;
};
