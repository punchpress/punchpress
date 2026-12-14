import { describe, expect, test } from "bun:test";
import {
  Editor,
  PERF_COUNTERS,
  type PerfSpanSample,
  setPerfSink,
} from "@punchpress/engine";
import type { Canvas2dRasterCapabilities } from "../../../src/platform/raster/canvas2d-raster-capabilities";
import { createCanvas2dRasterRuntime } from "../../../src/platform/raster/canvas2d-raster-runtime";

const createFakeContext = () => ({
  arc: () => undefined,
  beginPath: () => undefined,
  clearRect: () => undefined,
  clip: () => undefined,
  closePath: () => undefined,
  createImageData: (width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
    height,
    width,
  }),
  createRadialGradient: () => ({ addColorStop: () => undefined }),
  drawImage: () => undefined,
  fill: () => undefined,
  fillRect: () => undefined,
  fillStyle: "#000000",
  getImageData: (_x: number, _y: number, width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4),
    height,
    width,
  }),
  globalAlpha: 1,
  globalCompositeOperation: "source-over",
  imageSmoothingEnabled: true,
  imageSmoothingQuality: "high",
  lineCap: "round",
  lineJoin: "round",
  lineTo: () => undefined,
  lineWidth: 1,
  moveTo: () => undefined,
  putImageData: () => undefined,
  rect: () => undefined,
  resetTransform: () => undefined,
  restore: () => undefined,
  rotate: () => undefined,
  save: () => undefined,
  scale: () => undefined,
  setTransform: () => undefined,
  stroke: () => undefined,
  strokeStyle: "#000000",
  transform: () => undefined,
  translate: () => undefined,
});

const createMockCapabilities = () => {
  const counts = {
    createCanvas: 0,
    decodeImage: 0,
    encodeCanvas: 0,
  };
  let encodeVersion = 0;

  const capabilities: Canvas2dRasterCapabilities = {
    createCanvas: (width, height) => {
      counts.createCanvas += 1;
      const context = createFakeContext();
      return {
        getContext: () => context,
        height,
        width,
      } as unknown as HTMLCanvasElement;
    },
    decodeImage: async (_src) => {
      counts.decodeImage += 1;
      await Promise.resolve();
      return {} as CanvasImageSource;
    },
    encodeCanvas: (canvas) => {
      counts.encodeCanvas += 1;
      encodeVersion += 1;
      return Promise.resolve(
        `data:image/png;base64,encoded-${encodeVersion}-${canvas.width}x${canvas.height}`
      );
    },
  };

  return { capabilities, counts };
};

const createFrameNode = (id = "frame-1") => ({
  background: "#ffffff",
  height: 600,
  id,
  locked: false,
  name: "Frame 1",
  parentId: "root",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  type: "artboard" as const,
  visible: true,
  width: 800,
});

const withPerfCapture = async <T>(
  run: (capture: {
    counters: Record<string, number>;
    spans: PerfSpanSample[];
  }) => Promise<T> | T
) => {
  const counters: Record<string, number> = {};
  const spans: PerfSpanSample[] = [];
  setPerfSink({
    incrementCounter: (name, delta = 1) => {
      counters[name] = (counters[name] ?? 0) + delta;
    },
    recordDuration: () => undefined,
    recordSpan: (span) => {
      spans.push(span);
    },
  });

  try {
    return await run({ counters, spans });
  } finally {
    setPerfSink(null);
  }
};

describe("Canvas2D raster cold-start and snapshot caching", () => {
  test("materializing a new empty layer on brush pointerdown paints the first dab synchronously with zero image decodes", async () => {
    await withPerfCapture(async ({ counters }) => {
      const { capabilities, counts } = createMockCapabilities();
      const rasterSurface = createCanvas2dRasterRuntime(capabilities);
      const editor = new Editor({ rasterSurface });
      const frame = createFrameNode();

      editor.nodes.insert([
        frame,
        {
          id: "empty-1",
          locked: false,
          name: "Layer 1",
          opacity: 1,
          parentId: frame.id,
          type: "empty",
          visible: true,
        },
      ]);
      editor.selection.select("empty-1");
      editor.tools.setActive("brush");

      const session = editor.tools.dispatchNodePointerDown({
        node: frame,
        point: { x: 200, y: 200 },
      });

      // First dab MUST land synchronously on pointerdown (no async decode barrier).
      expect(counters[PERF_COUNTERS.rasterStrokeDabs] ?? 0).toBeGreaterThan(0);
      expect(counts.decodeImage).toBe(0);
      expect(counters[PERF_COUNTERS.rasterSurfaceDecodeCount] ?? 0).toBe(0);
      expect(counters[PERF_COUNTERS.rasterSurfaceSyncEncodeCount] ?? 0).toBe(0);

      // Resident presentation must already be mounted before any microtask resolves.
      expect(rasterSurface.getPresentation("empty-1")).not.toBeNull();

      await session?.complete({ point: { x: 240, y: 210 } });
      expect(counts.decodeImage).toBe(0);
    });
  });

  test("creating a new brush layer directly on a Frame paints synchronously with zero decodes", async () => {
    await withPerfCapture(async ({ counters }) => {
      const { capabilities, counts } = createMockCapabilities();
      const rasterSurface = createCanvas2dRasterRuntime(capabilities);
      const editor = new Editor({ rasterSurface });
      const frame = createFrameNode();

      editor.nodes.insert([frame]);
      editor.selection.select(frame.id);
      editor.tools.setActive("brush");

      const session = editor.tools.dispatchNodePointerDown({
        node: frame,
        point: { x: 150, y: 150 },
      });

      const imageNode = editor.nodes.all.find((node) => node.type === "image");
      expect(imageNode).toBeDefined();
      expect(counters[PERF_COUNTERS.rasterStrokeDabs] ?? 0).toBeGreaterThan(0);
      expect(counts.decodeImage).toBe(0);
      expect(
        imageNode ? rasterSurface.getPresentation(imageNode.id) : null
      ).not.toBeNull();

      await session?.complete({ point: { x: 180, y: 170 } });
      expect(counts.decodeImage).toBe(0);
    });
  });

  test("snapshotSurfaceAsync caches encoded PNG per pixel revision and invalidates on stroke commit and undo", async () => {
    await withPerfCapture(async ({ counters }) => {
      const { capabilities, counts } = createMockCapabilities();
      const rasterSurface = createCanvas2dRasterRuntime(capabilities);
      const editor = new Editor({ rasterSurface });
      const frame = createFrameNode();

      editor.nodes.insert([frame]);
      editor.selection.select(frame.id);
      editor.tools.setActive("brush");

      const firstStroke = editor.tools.dispatchNodePointerDown({
        node: frame,
        point: { x: 100, y: 100 },
      });
      await firstStroke?.complete({ point: { x: 140, y: 120 } });

      // First serialize encodes the painted layer once.
      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(1);
      expect(counters[PERF_COUNTERS.rasterSurfaceEncodeCount]).toBe(1);

      // Second serialize with no pixel changes MUST reuse the cached snapshot.
      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(1);
      expect(counters[PERF_COUNTERS.rasterSurfaceEncodeCount]).toBe(1);

      // Adding a new empty layer does not mutate the painted layer's pixels.
      editor.nodes.addEmptyLayer();
      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(1);

      // Painting another stroke on the raster layer invalidates the cache.
      const rasterNode = editor.nodes.all.find((node) => node.type === "image");
      expect(rasterNode).toBeDefined();
      if (!rasterNode) {
        return;
      }
      editor.selection.select(rasterNode.id);
      const secondStroke = editor.tools.dispatchNodePointerDown({
        node: rasterNode,
        point: { x: 200, y: 200 },
      });
      await secondStroke?.complete({ point: { x: 250, y: 220 } });

      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(2);

      // Undo mutates the canvas pixels back, invalidating the cache again.
      editor.history.undo();
      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(3);

      // Another serialize immediately after undo reuses the new cached snapshot.
      await editor.document.serializeAsync();
      expect(counts.encodeCanvas).toBe(3);

      // Concurrent serializations on a newly mutated surface must coalesce to ONE encode.
      editor.history.redo();
      await Promise.all([
        editor.document.serializeAsync(),
        editor.document.serializeAsync(),
      ]);
      expect(counts.encodeCanvas).toBe(4);
    });
  });
});
