// Writes packages/engine/fixtures/svg-import/nb3-layering.svg: a hand-made
// stand-in for Nano Banana 3 `svg_layering` output (live text, `<g>` layers,
// base64 PNG layers) until a real sample exists. Run with
// `bun scripts/fixtures/build-svg-import-fixtures.ts`.
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const chunk = (type: string, data: Uint8Array) => {
  const body = new Uint8Array([...Buffer.from(type, "ascii"), ...data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  out.set(body, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

// RGB PNG filled with a vertical gradient from `top` to `bottom`.
const createPng = (
  width: number,
  height: number,
  top: number[],
  bottom: number[]
) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const rows: number[] = [];

  for (let y = 0; y < height; y += 1) {
    const t = height === 1 ? 0 : y / (height - 1);
    rows.push(0);

    for (let x = 0; x < width; x += 1) {
      rows.push(
        ...top.map((channel, index) =>
          Math.round(channel + (bottom[index] - channel) * t)
        )
      );
    }
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from(rows))),
    chunk("IEND", new Uint8Array()),
  ]).toString("base64");
};

const background = createPng(8, 10, [255, 214, 165], [255, 173, 173]);
const mascot = createPng(6, 6, [29, 53, 87], [69, 123, 157]);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1024" height="1280" viewBox="0 0 1024 1280">
  <defs>
    <clipPath id="badge-clip">
      <circle cx="300" cy="300" r="300"/>
    </clipPath>
    <filter id="soft-glow">
      <feGaussianBlur stdDeviation="4"/>
    </filter>
  </defs>
  <image id="background" x="0" y="0" width="1024" height="1280" preserveAspectRatio="none" href="data:image/png;base64,${background}"/>
  <g id="illustration" transform="translate(212 260)">
    <image id="mascot" width="600" height="600" clip-path="url(#badge-clip)" xlink:href="data:image/png;base64,${mascot}"/>
  </g>
  <g id="typography">
    <text id="headline" x="512" y="1060" text-anchor="middle" font-family="'Bebas Neue', sans-serif" font-weight="700" font-size="96" fill="#1d3557" letter-spacing="4.8" filter="url(#soft-glow)">SUMMER CAMP</text>
    <text id="tagline" x="512" y="1150" text-anchor="middle" font-family="Inter" font-size="40" fill="#e63946">
      <tspan x="512" dy="0">Est. 2026</tspan>
      <tspan x="512" dy="48">Lake Tahoe</tspan>
    </text>
  </g>
</svg>
`;

writeFileSync(
  new URL(
    "../../packages/engine/fixtures/svg-import/nb3-layering.svg",
    import.meta.url
  ),
  svg
);
