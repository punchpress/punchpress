import { describe, expect, spyOn, test } from "bun:test";
import { createDefaultArtboardNode, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  defaultSettings,
  type ExportJob,
  type ExportSettings,
  type ExportSource,
} from "../../../src/platform/export-plan";
import type { ExportRasterCapabilities } from "../../../src/platform/export-raster-cache";
import { createExportSession } from "../../../src/platform/export-session";

const MINIMAL_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
  0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44,
  0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8, 0xcf, 0xc0, 0xf0, 0x1f, 0x00, 0x05, 0x00,
  0x01, 0xff, 0x89, 0x99, 0x3d, 0x1d, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

const MINIMAL_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01,
  0x00, 0x00, 0x3f, 0x00, 0xff, 0xd9,
]);

const createTestCapabilities = () => {
  let decodeCount = 0;
  let drawImageCount = 0;
  let encodeCount = 0;
  let urlCounter = 0;
  const createdUrls: string[] = [];
  const revokedUrls: string[] = [];
  const createdCanvases: Array<{ height: number; width: number }> = [];

  const capabilities: ExportRasterCapabilities = {
    createCanvas: (width, height) => {
      const canvas = { height, width };
      createdCanvases.push(canvas);
      return {
        canvas,
        drawImage: () => {
          drawImageCount += 1;
        },
        fillRect: () => {},
        fillStyle: "",
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
      } as unknown as CanvasRenderingContext2D;
    },
    decodeSvg: async () => {
      decodeCount += 1;
      urlCounter += 1;
      const url = `blob:svg-${urlCounter}`;
      createdUrls.push(url);
      return {
        image: {
          naturalHeight: 100,
          naturalWidth: 200,
        } as HTMLImageElement,
        url,
      };
    },
    encodeCanvas: async (_canvas, mimeType) => {
      encodeCount += 1;
      const bytes = mimeType === "image/jpeg" ? MINIMAL_JPEG : MINIMAL_PNG;
      return new Blob([bytes], { type: mimeType });
    },
    revokeUrl: (url) => {
      revokedUrls.push(url);
    },
  };

  return {
    capabilities,
    get createdCanvases() {
      return createdCanvases;
    },
    get createdUrls() {
      return createdUrls;
    },
    get decodeCount() {
      return decodeCount;
    },
    get drawImageCount() {
      return drawImageCount;
    },
    get encodeCount() {
      return encodeCount;
    },
    get revokedUrls() {
      return revokedUrls;
    },
  };
};

const createTestEditor = () => {
  const editor = new Editor();
  const frame = {
    ...createDefaultArtboardNode("Frame 1"),
    background: "#112233",
    height: 100,
    id: "frame-1",
    width: 200,
  };
  editor.document.load(createPunchFileFromNodes([frame]));
  return editor;
};

const source: ExportSource = {
  hasBackground: true,
  ids: ["frame-1"],
  name: "Frame 1",
  size: { height: 100, width: 200 },
};

const job = (overrides: Partial<ExportJob> = {}): ExportJob => ({
  fileName: "Frame 1.png",
  height: 100,
  rowId: 1,
  source,
  width: 200,
  ...overrides,
});

describe("ExportSession multi-stage caching", () => {
  test("reuses raw PNG bytes when only DPI changes and reuses final blob when only filename changes", async () => {
    const harness = createTestCapabilities();
    const editor = createTestEditor();
    const exportLayersSpy = spyOn(editor.document, "exportLayers");
    const session = createExportSession(editor, harness.capabilities);

    const settings72: ExportSettings = { ...defaultSettings, dpi: "72" };
    const settings300: ExportSettings = { ...defaultSettings, dpi: "300" };

    const first = await session.prepareJob(job(), settings72, false);
    expect(exportLayersSpy).toHaveBeenCalledTimes(1);
    expect(harness.decodeCount).toBe(1);
    expect(harness.drawImageCount).toBe(1);
    expect(harness.encodeCount).toBe(1);

    const renamed = await session.prepareJob(
      job({ fileName: "Frame 1-renamed.png", rowId: 99 }),
      settings72,
      false
    );
    expect(renamed).toBe(first);
    expect(harness.encodeCount).toBe(1);

    expect(session.hasRawEncoded(job(), settings300, false)).toBe(true);
    const highDpi = await session.prepareJob(job(), settings300, false);
    expect(highDpi).not.toBe(first);
    expect(exportLayersSpy).toHaveBeenCalledTimes(1);
    expect(harness.decodeCount).toBe(1);
    expect(harness.drawImageCount).toBe(1);
    expect(harness.encodeCount).toBe(1);

    session.clear();
    expect(harness.revokedUrls).toEqual(harness.createdUrls);
  });

  test("reuses rendered canvas when scrubbing JPEG quality and deduplicates concurrent prepares", async () => {
    const harness = createTestCapabilities();
    const editor = createTestEditor();
    const session = createExportSession(editor, harness.capabilities);

    const q85: ExportSettings = {
      ...defaultSettings,
      format: "jpg",
      quality: 85,
    };
    const q60: ExportSettings = { ...q85, quality: 60 };

    const [a, b] = await Promise.all([
      session.prepareJob(job({ fileName: "Frame 1.jpg" }), q85, false),
      session.prepareJob(job({ fileName: "Frame 1.jpg" }), q85, false),
    ]);
    expect(a).toBe(b);
    expect(harness.decodeCount).toBe(1);
    expect(harness.drawImageCount).toBe(1);
    expect(harness.encodeCount).toBe(1);

    await session.prepareJob(job({ fileName: "Frame 1.jpg" }), q60, false);
    expect(harness.decodeCount).toBe(1);
    expect(harness.drawImageCount).toBe(1);
    expect(harness.encodeCount).toBe(2);

    session.clear();
    expect(
      harness.createdCanvases.every(
        (canvas) => canvas.width === 0 && canvas.height === 0
      )
    ).toBe(true);
  });

  test("reuses decoded SVG across multiple output sizes and format switches", async () => {
    const harness = createTestCapabilities();
    const editor = createTestEditor();
    const exportLayersSpy = spyOn(editor.document, "exportLayers");
    const session = createExportSession(editor, harness.capabilities);

    await session.prepareJob(
      job({ height: 100, width: 200 }),
      defaultSettings,
      false
    );
    await session.prepareJob(
      job({ height: 50, width: 100 }),
      defaultSettings,
      false
    );
    await session.prepareJob(
      job({ fileName: "Frame 1.svg" }),
      { ...defaultSettings, format: "svg" },
      false
    );

    expect(exportLayersSpy).toHaveBeenCalledTimes(1);
    expect(harness.decodeCount).toBe(1);
    expect(harness.drawImageCount).toBe(2);
    expect(harness.encodeCount).toBe(2);

    session.clear();
  });
});
