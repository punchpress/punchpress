import { afterAll, beforeAll, expect, test } from "bun:test";
import { inflateSync } from "node:zlib";
import { type BrowserServer, chromium, type Page } from "playwright-core";
import { addJpegMetadata } from "../src/jpeg-metadata";
import { addPngMetadata } from "../src/png-metadata";
import { rasterizeSvg, type RasterizeSvgOptions } from "../src/rasterize-svg";
import { decodeRgbaPng, readPngChunks } from "./png";

let browserServer: BrowserServer;
let page: Page;

beforeAll(async () => {
  browserServer = await chromium.launchServer({ args: ["--disable-gpu"] });
  const browser = await chromium.connect(browserServer.wsEndpoint());
  page = await browser.newPage();
  await page.addScriptTag({
    content: `window.rasterizeSvg = ${rasterizeSvg.toString()};`,
  });
}, 20_000);

afterAll(() => browserServer?.kill(), 20_000);

const rasterize = async (options: RasterizeSvgOptions) =>
  Buffer.from(
    await page.evaluate(async (request) => {
      const run = (window as unknown as { rasterizeSvg: typeof rasterizeSvg })
        .rasterizeSvg;
      const blob = await run(request);
      return [...new Uint8Array(await blob.arrayBuffer())];
    }, options)
  );

const p3Svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8">
  <rect width="8" height="8" fill="color(display-p3 1 0.3 0.2)"/>
</svg>`;

const redPrimaryX = (profile: Buffer) => {
  const count = profile.readUInt32BE(128);
  for (let index = 0; index < count; index++) {
    const tag = 132 + index * 12;
    if (profile.toString("ascii", tag, tag + 4) === "rXYZ") {
      return profile.readInt32BE(profile.readUInt32BE(tag + 4) + 8) / 65_536;
    }
  }
  throw new Error("ICC profile has no red primary.");
};

const jpegProfile = (jpeg: Buffer) => {
  const identifier = Buffer.from("ICC_PROFILE\0");
  const start = jpeg.indexOf(identifier) + identifier.length + 2;
  return jpeg.subarray(start, start + jpeg.readUInt32BE(start));
};

test("the PNG export preserves wide-gamut RGB values and ICC while replacing DPI", async () => {
  const frame = {
    height: 8,
    mimeType: "image/png",
    svg: p3Svg,
    width: 8,
  } as const;
  const p3 = await rasterize({ ...frame, colorSpace: "display-p3" });
  const srgb = await rasterize(frame);
  const updated = addPngMetadata(
    addPngMetadata(p3, 72, "display-p3"),
    300,
    "display-p3"
  );
  const chunks = readPngChunks(updated);
  const profile = chunks.find(({ type }) => type === "iCCP")?.data;
  if (!profile) {
    throw new Error("PNG export has no ICC profile.");
  }
  const output = decodeRgbaPng(updated);
  const srgbOutput = decodeRgbaPng(srgb);
  const densities = chunks.filter(({ type }) => type === "pHYs");

  expect([output.width, output.height]).toEqual([8, 8]);
  expect([...output.data.subarray(0, 4)]).toEqual([255, 77, 51, 255]);
  expect([...srgbOutput.data.subarray(0, 4)]).not.toEqual([255, 77, 51, 255]);
  expect(
    redPrimaryX(inflateSync(profile.subarray(profile.indexOf(0) + 2)))
  ).toBeCloseTo(0.515, 2);
  expect(densities).toHaveLength(1);
  expect([...densities[0].data]).toEqual([0, 0, 46, 35, 0, 0, 46, 35, 1]);
  expect(chunks.some(({ type }) => type === "sRGB")).toBe(false);
  expect(() => addPngMetadata(srgb, 300, "display-p3")).toThrow("profile");
});

test("the JPEG export preserves its P3 profile while setting JFIF density", async () => {
  const jpeg = await rasterize({
    colorSpace: "display-p3",
    height: 8,
    mimeType: "image/jpeg",
    svg: p3Svg,
    width: 8,
  });
  const updated = Buffer.from(
    addJpegMetadata(jpeg, { colorSpace: "display-p3", dpi: 300 })
  );
  const withoutJfif = Buffer.concat([jpeg.subarray(0, 2), jpeg.subarray(20)]);
  const withoutIcc = Buffer.concat([
    jpeg.subarray(0, 20),
    jpeg.subarray(22 + jpeg.readUInt16BE(22)),
  ]);
  const inserted = Buffer.from(
    addJpegMetadata(withoutJfif, { colorSpace: "display-p3", dpi: 300 })
  );

  expect(updated.toString("ascii", 6, 11)).toBe("JFIF\0");
  expect([
    updated[13],
    updated.readUInt16BE(14),
    updated.readUInt16BE(16),
  ]).toEqual([1, 300, 300]);
  expect(inserted).toEqual(updated);
  expect(jpegProfile(updated)).toEqual(jpegProfile(jpeg));
  expect(redPrimaryX(jpegProfile(updated))).toBeCloseTo(0.515, 2);
  expect(() =>
    addJpegMetadata(withoutIcc, { colorSpace: "display-p3" })
  ).toThrow("profile");
});

test("JPEG quality changes the encoded image size", async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
    <defs><linearGradient id="a" x2="100%" y2="100%"><stop stop-color="#123456"/><stop offset="1" stop-color="#fedcba"/></linearGradient></defs>
    <rect width="64" height="64" fill="url(#a)"/>
  </svg>`;
  const frame = { height: 64, mimeType: "image/jpeg", svg, width: 64 } as const;
  const low = await rasterize({ ...frame, quality: 0.1 });
  const high = await rasterize({ ...frame, quality: 1 });

  expect(high.length).toBeGreaterThan(low.length);
});

test("nearest-neighbor scaling keeps hard pixel edges while smoothing interpolates", async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2" height="1">
    <rect width="2" height="1" fill="white"/><rect width="1" height="1"/>
  </svg>`;
  const frame = { height: 4, mimeType: "image/png", svg, width: 8 } as const;
  const sharp = decodeRgbaPng(
    await rasterize({ ...frame, resampling: "pixelated" })
  );
  const smooth = decodeRgbaPng(
    await rasterize({ ...frame, resampling: "smooth" })
  );
  const row = (data: Uint8Array) =>
    [...data.subarray(0, 32)].filter((_, index) => index % 4 === 0);

  expect(row(sharp.data)).toEqual([0, 0, 0, 0, 255, 255, 255, 255]);
  expect(smooth.data[3 * 4]).toBeGreaterThan(0);
  expect(smooth.data[4 * 4]).toBeLessThan(255);
});
