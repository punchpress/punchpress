import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  createDefaultNode,
} from "@punchpress/engine";
import {
  createPunchFileFromNodes,
  MissingDocumentFontsError,
} from "@punchpress/punch-schema";
import { readFontFile } from "../src/font-directory";
import { RenderLimitError } from "../src/render-errors";
import { createRenderer } from "../src/renderer";
import { decodeRgbaPng, encodeRgbaPng, readPngChunks } from "./png";

const FONT_PATH = createRequire(
  resolve(import.meta.dir, "../../../apps/web/package.json")
).resolve(
  "@fontsource/source-sans-pro/files/source-sans-pro-latin-400-normal.woff"
);
const FRAME = { height: 5400, width: 4500, x: 1000, y: 500 };
const RASTER = { height: 800, width: 1000, x: 200, y: 300 };

// Noise with every alpha value, so premultiplied-storage drift would show.
const createRaster = () => {
  const data = new Uint8Array(RASTER.width * RASTER.height * 4);
  let seed = 7;
  for (let index = 0; index < data.length; index++) {
    seed = (seed * 1_103_515_245 + 12_345) % 4_294_967_296;
    data[index] = Math.floor(seed / 16_777_216);
  }
  for (let pixel = 0; pixel < data.length / 4; pixel += 2) {
    data[pixel * 4 + 3] = 255;
  }
  return { data, height: RASTER.height, width: RASTER.width };
};

const raster = createRaster();

const createFixture = () => {
  const frame = {
    ...createDefaultArtboardNode("Print"),
    background: null,
    height: FRAME.height,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: FRAME.x, y: FRAME.y },
    width: FRAME.width,
  };
  const image = {
    ...createDefaultImageNode({
      height: RASTER.height,
      src: `data:image/png;base64,${encodeRgbaPng(raster).toString("base64")}`,
      width: RASTER.width,
    }),
    parentId: frame.id,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: FRAME.x + RASTER.x,
      y: FRAME.y + RASTER.y,
    },
  };
  const text = {
    ...createDefaultNode({
      family: "Source Sans Pro",
      fullName: "Source Sans Pro",
      postscriptName: "SourceSansPro-Regular",
      style: "Regular",
    }),
    fontSize: 400,
    parentId: frame.id,
    text: "PRINT",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: FRAME.x + 2000,
      y: FRAME.y + 3000,
    },
  };
  const other = {
    ...createDefaultArtboardNode("Other"),
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 7000, y: 0 },
  };
  const otherText = {
    ...createDefaultNode({
      family: "Nope Sans",
      fullName: "Nope Sans",
      postscriptName: "NopeSans",
      style: "Bold",
    }),
    parentId: other.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 7100, y: 100 },
  };

  return {
    bytes: new TextEncoder().encode(
      createPunchFileFromNodes([frame, image, text, other, otherText] as any)
    ),
    imageId: image.id,
  };
};

const fixture = createFixture();
const fontFaces = [await readFontFile(FONT_PATH)];
const renderer = createRenderer();

let cliStderr = "";
let cliSvg = "";

beforeAll(async () => {
  await renderer.render({
    document: fixture.bytes,
    fontFaces,
    format: "png",
    scale: 0.1,
    target: { node: fixture.imageId },
  });

  const directory = await mkdtemp(join(tmpdir(), "punchpress-render-"));
  const input = join(directory, "doc.json");
  const output = join(directory, "print.svg");
  await writeFile(input, fixture.bytes);

  const cli = spawnSync(
    "bun",
    [
      resolve(import.meta.dir, "../src/cli.ts"),
      "render",
      input,
      "--frame",
      "Print",
      "--font",
      FONT_PATH,
      "--out",
      output,
    ],
    { encoding: "utf8" }
  );
  cliStderr = cli.stderr;
  cliSvg = await readFile(output, "utf8");
});

afterAll(() => renderer.close());

describe("punchpress render", () => {
  test("a print frame renders at native size with transparency, exact raster pixels, outlined text, and stable bytes", async () => {
    const request = {
      document: fixture.bytes,
      dpi: 300,
      fontFaces,
      format: "png" as const,
      target: { frame: "Print" },
    };
    const first = await renderer.render(request);
    const second = await renderer.render(request);
    const image = decodeRgbaPng(first.bytes);
    const phys = readPngChunks(first.bytes).find(
      (chunk) => chunk.type === "pHYs"
    )?.data;

    expect([first.width, first.height, image.width, image.height]).toEqual([
      4500, 5400, 4500, 5400,
    ]);
    expect(Math.round(phys?.readUInt32BE(0) * 0.0254)).toBe(300);
    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(
      true
    );
    expect(image.data[3]).toBe(0);

    let opaqueMismatches = 0;
    let alphaMismatches = 0;
    let maxDrift = 0;
    for (let y = 0; y < RASTER.height; y++) {
      for (let x = 0; x < RASTER.width; x++) {
        const source = (y * RASTER.width + x) * 4;
        const output = ((RASTER.y + y) * FRAME.width + RASTER.x + x) * 4;
        const alpha = raster.data[source + 3];
        alphaMismatches += image.data[output + 3] === alpha ? 0 : 1;
        for (let channel = 0; channel < 3; channel++) {
          const drift = Math.abs(
            image.data[output + channel] - raster.data[source + channel]
          );
          if (alpha === 255) {
            opaqueMismatches += drift ? 1 : 0;
          } else if (alpha > 0) {
            maxDrift = Math.max(maxDrift, drift);
          }
        }
      }
    }

    console.log(`premultiplied drift on translucent pixels: max ${maxDrift}`);
    expect({ alphaMismatches, opaqueMismatches }).toEqual({
      alphaMismatches: 0,
      opaqueMismatches: 0,
    });

    let inked = 0;
    // Text sits centered on its x with its baseline on its y.
    for (let y = 2700; y < 3000; y++) {
      for (let x = 1500; x < 2500; x++) {
        inked += image.data[(y * FRAME.width + x) * 4 + 3] > 0 ? 1 : 0;
      }
    }
    expect(inked).toBeGreaterThan(1000);
  });

  test("the CLI writes an SVG with text as outlines", () => {
    expect(cliStderr).toBe("");
    expect(cliSvg).toContain('width="4500" height="5400"');
    expect(cliSvg).not.toContain("<text");
    expect(cliSvg).not.toContain('fill="#2d2d2d"');
  });

  test("a missing font fails the render and names the face", async () => {
    const render = renderer.render({
      document: fixture.bytes,
      fontFaces,
      format: "png",
      target: { frame: "Other" },
    });

    await expect(render).rejects.toBeInstanceOf(MissingDocumentFontsError);
    await expect(render).rejects.toMatchObject({
      missingFonts: [
        expect.objectContaining({ family: "Nope Sans", style: "Bold" }),
      ],
    });
  });

  test("an agent screenshot of one node crops to its bounds at the asked scale", async () => {
    const result = await renderer.render({
      document: fixture.bytes,
      fontFaces,
      format: "png",
      scale: 0.5,
      target: { node: fixture.imageId },
    });

    expect([result.width, result.height]).toEqual([500, 400]);
  });

  test("a rotated layer stored at a host URL screenshots whole", async () => {
    const directory = await mkdtemp(join(tmpdir(), "punchpress-render-"));
    const rasterPath = join(directory, "layer.png");
    await writeFile(rasterPath, encodeRgbaPng(raster));
    const layer = {
      ...createDefaultImageNode({
        height: RASTER.height,
        src: pathToFileURL(rasterPath).href,
        width: RASTER.width,
      }),
      transform: { rotation: 90, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    };

    const result = await renderer.render({
      document: createPunchFileFromNodes([layer] as any),
      format: "png",
      target: { node: layer.id },
    });
    const image = decodeRgbaPng(result.bytes);
    const center = (400 * image.width + 500) * 4;

    expect([result.width, result.height]).toEqual([800, 1000]);
    expect(image.data[center + 3]).toBeGreaterThan(0);
  });

  test("a layer mask stored at a host URL still hides its half of the layer", async () => {
    const directory = await mkdtemp(join(tmpdir(), "punchpress-render-"));
    const maskPath = join(directory, "mask.png");
    await writeFile(
      maskPath,
      encodeRgbaPng({
        data: new Uint8Array(100 * 100 * 4),
        height: 100,
        width: 100,
      })
    );
    const opaque = {
      data: new Uint8Array(200 * 100 * 4).fill(255),
      height: 100,
      width: 200,
    };
    const layer = {
      ...createDefaultImageNode({
        height: 100,
        src: `data:image/png;base64,${encodeRgbaPng(opaque).toString("base64")}`,
        width: 200,
      }),
      mask: {
        assetId: "asset:mask",
        bounds: { height: 100, width: 100, x: 0, y: 0 },
        density: 1,
        enabled: true,
        feather: 0,
        linked: true,
        outside: 255,
        placement: null,
        src: pathToFileURL(maskPath).href,
      },
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    };

    const result = await renderer.render({
      document: createPunchFileFromNodes([layer] as any),
      format: "png",
      target: { node: layer.id },
    });
    const image = decodeRgbaPng(result.bytes);
    const alphaAt = (x: number) => image.data[(50 * image.width + x) * 4 + 3];

    expect([alphaAt(50), alphaAt(150)]).toEqual([0, 255]);
  });

  test("a scale past the canvas limits fails with the largest scale that fits", async () => {
    const render = renderer.render({
      document: fixture.bytes,
      fontFaces,
      format: "png",
      scale: 4,
      target: { frame: "Print" },
    });

    await expect(render).rejects.toBeInstanceOf(RenderLimitError);
    await expect(render).rejects.toMatchObject({ maxScale: 2.02 });
  });
});
