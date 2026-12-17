import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  createRasterOperationRecorder,
  createRasterStroke,
  Editor,
  RASTER_BRUSH_PRESETS,
  type RasterStrokeContext,
  type RasterStrokeSettings,
  type RasterTarget,
} from "@punchpress/engine";
import { getSnapshotNodes, parsePunchFile } from "@punchpress/punch-schema";
import { createCanvas2dBrushTipCache } from "../../src/platform/raster/brush-tip-cache";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";

const settings: RasterStrokeSettings = {
  angle: 0,
  angleJitter: 0,
  color: "#3366FF",
  flow: 1,
  hardness: 1,
  opacity: 0.75,
  roundness: 1,
  scatter: 0,
  seed: 1,
  size: 20,
  sizeJitter: 0,
  smoothing: 0,
  spacing: 0,
  tip: { kind: "round" },
};

const target: RasterTarget = {
  bounds: { height: 100, width: 100, x: 0, y: 0 },
  id: "existing-raster",
  pixelSize: { height: 200, width: 200 },
};

describe("Canvas2D Raster surface", () => {
  test("invalidates a stale presentation while decoding a replacement", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,first",
      width: target.pixelSize.width,
    });

    let finishDecode: ((image: CanvasImageSource) => void) | null = null;

    browser.capabilities.decodeImage = () =>
      new Promise((resolve) => {
        finishDecode = resolve;
      });

    const replacement = runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,replacement",
      width: target.pixelSize.width,
    });

    expect(runtime.getPresentation(target.id)).toBeNull();
    expect(runtime.resolveSurface(target)).toBeNull();

    finishDecode?.({ decoded: true } as unknown as CanvasImageSource);
    await replacement;

    expect(runtime.getPresentation(target.id)).not.toBeNull();
  });

  test("retains removed surfaces for history until the document resets", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await Promise.all([
      runtime.ensureSurface({
        height: target.pixelSize.height,
        id: target.id,
        src: "data:image/png;base64,first",
        width: target.pixelSize.width,
      }),
      runtime.ensureSurface({
        height: 10,
        id: "removed-raster",
        src: "data:image/png;base64,second",
        width: 10,
      }),
    ]);

    runtime.retainTargets?.([target.id]);

    expect(runtime.getPresentation(target.id)).not.toBeNull();
    expect(runtime.getPresentation("removed-raster")).not.toBeNull();

    runtime.resetSurfaces();

    expect(runtime.getPresentation(target.id)).toBeNull();
    expect(runtime.getPresentation("removed-raster")).toBeNull();
  });

  test("can retry a failed source decode", async () => {
    const browser = createFakeCanvasBrowser();
    let decodeCount = 0;
    const runtime = createCanvas2dRasterRuntime({
      ...browser.capabilities,
      decodeImage: () => {
        decodeCount += 1;

        if (decodeCount === 1) {
          return Promise.reject(new Error("decode failed"));
        }

        return Promise.resolve({ decoded: true });
      },
    });
    const input = {
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    };

    await expect(runtime.ensureSurface(input)).rejects.toThrow("decode failed");
    await runtime.ensureSurface(input);

    expect(decodeCount).toBe(2);
    expect(runtime.getPresentation(target.id)).not.toBeNull();
  });

  test("maps one stable Canvas through resized source geometry", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const presentation = await runtime.ensureSurface({
      bounds: { height: 100, width: 120, x: -20, y: -10 },
      height: 100,
      id: target.id,
      sourceBounds: { height: 60, width: 80, x: 0, y: 0 },
      src: "data:image/png;base64,existing",
      width: 120,
    });

    expect(
      runtime.getSurfaceGeometry(target.id, {
        height: 120,
        width: 160,
        x: 0,
        y: 0,
      })
    ).toEqual({
      bounds: { height: 200, width: 240, x: -40, y: -20 },
      pixelSize: { height: 100, width: 120 },
    });
    expect(runtime.getPresentation(target.id)?.canvas).toBe(
      presentation.canvas
    );
  });

  test("repeated artboard resizes scale the retained pixels and their offset together", async () => {
    const runtime = createCanvas2dRasterRuntime(
      createFakeCanvasBrowser().capabilities
    );
    const editor = new Editor({ rasterSurface: runtime });
    const frame = { ...createDefaultArtboardNode(), height: 100, width: 120 };
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      parentId: frame.id,
      transform: { ...frame.transform, x: 20, y: 10 },
    };
    editor.getState().loadNodes([frame, node]);
    await runtime.ensureSurface({
      bounds: { height: 100, width: 120, x: -20, y: -10 },
      height: 100,
      id: node.id,
      sourceBounds: { height: 60, width: 80, x: 0, y: 0 },
      src: node.src,
      width: 120,
    });

    expect(await editor.raster.resize(node.id, { width: 40 })).toBe(true);
    const reduced = runtime.getPresentation(node.id);
    expect(reduced).toMatchObject({
      canvas: { height: 50, width: 60 },
      height: 50,
      sourceBounds: { height: 30, width: 40, x: 0, y: 0 },
      width: 60,
      x: -10,
      y: -5,
    });
    expect(await editor.raster.resize(node.id, { width: 80 })).toBe(true);
    expect(runtime.getPresentation(node.id)).toMatchObject({
      canvas: { height: 100, width: 120 },
      height: 100,
      width: 120,
      x: -20,
      y: -10,
    });
    expect(editor.history.undo()).toBe(true);
    expect(runtime.getPresentation(node.id)).toBe(reduced);
  });

  test("atomically publishes one high-quality resampled Canvas with reversible identity", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const before = await runtime.ensureSurface({
      height: 60,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: 80,
    });

    const patch = await runtime.resampleSurface?.({
      bounds: { height: 90, width: 120, x: 0, y: 0 },
      pixelSize: { height: 90, width: 120 },
      sourceBounds: { height: 90, width: 120, x: 0, y: 0 },
      targetId: target.id,
    });
    const preparedCanvas = [...browser.contexts.keys()].at(-1);
    const afterContext = browser.contexts.get(preparedCanvas);

    expect(runtime.getPresentation(target.id)?.canvas).toBe(before.canvas);
    expect(preparedCanvas).not.toBe(before.canvas);
    expect({
      height: preparedCanvas?.height,
      width: preparedCanvas?.width,
    }).toEqual({
      height: 90,
      width: 120,
    });
    expect(afterContext?.imageSmoothingEnabled).toBe(true);
    expect(afterContext?.imageSmoothingQuality).toBe("high");
    expect(afterContext?.drawImageCalls).toContainEqual([
      before.canvas,
      0,
      0,
      80,
      60,
      0,
      0,
      120,
      90,
    ]);
    expect(browser.encodes).toEqual([]);

    patch?.redo();
    const after = runtime.getPresentation(target.id);
    expect(after?.canvas).toBe(preparedCanvas);
    patch?.undo();
    expect(runtime.getPresentation(target.id)?.canvas).toBe(before.canvas);
    patch?.redo();
    expect(runtime.getPresentation(target.id)?.canvas).toBe(after?.canvas);
  });

  test("lazy decode allocates persisted samples behind resized geometry", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime({
      ...browser.capabilities,
      decodeImage: async () => ({ decoded: true }),
    });
    const presentation = await runtime.ensureSurface({
      bounds: { height: 120, width: 160, x: 0, y: 0 },
      height: 60,
      id: target.id,
      sourceBounds: { height: 120, width: 160, x: 0, y: 0 },
      src: "data:image/png;base64,resized",
      width: 80,
    });

    expect({
      height: presentation.canvas.height,
      width: presentation.canvas.width,
    }).toEqual({ height: 60, width: 80 });
    expect(
      runtime.getSurfaceGeometry(target.id, {
        height: 120,
        width: 160,
        x: 0,
        y: 0,
      })
    ).toEqual({
      bounds: { height: 120, width: 160, x: 0, y: 0 },
      pixelSize: { height: 60, width: 80 },
    });
  });

  test("paints Hard Round dabs on the stable presented surface and reports dirty pixels", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });

    const presentation = runtime.getPresentation(target.id);
    const surface = runtime.resolveSurface(target);

    expect(surface).not.toBeNull();
    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }
    expect(runtime.getPresentation(target.id)?.canvas).toBe(
      presentation?.canvas
    );

    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 50, y: 50 },
      settings: { ...settings, opacity: 1 },
      surface,
      target,
    });
    stroke.append([{ x: 55, y: 50 }]);
    const commit = stroke.commit();
    const presentedContext = browser.contexts.get(presentation?.canvas);

    expect(presentedContext?.compositeModes).toContain("source-over");
    expect(presentedContext?.arcs).toContainEqual({
      endAngle: Math.PI * 2,
      radius: 20,
      startAngle: 0,
      x: 100,
      y: 100,
    });
    expect(presentedContext?.fillCount).toBeGreaterThan(0);
    expect(presentedContext?.fillCount).toBeLessThanOrEqual(
      presentedContext?.arcs.length ?? 0
    );
    expect(commit).toMatchObject({
      dirtyRegion: { height: 40, width: 50, x: 80, y: 80 },
      targetId: target.id,
    });
    expect(browser.hotPathReadbacks).toEqual([]);
    expect(browser.encodes).toEqual([]);
  });

  test("commits an exact reversible patch without replacing or encoding the presented canvas", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });

    const presentation = runtime.getPresentation(target.id);
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 50, y: 50 },
      settings: { ...settings, opacity: 1 },
      surface,
      target,
    });
    const samples = 25;
    const initialCount = browser.createdCanvasSizes.length;
    for (let i = 1; i <= samples; i++) {
      stroke.append([{ x: 50 + i, y: 50 }]);
    }
    const allocations = browser.createdCanvasSizes.length - initialCount;
    expect(allocations).toBeLessThan(samples);

    const commit = stroke.commit();
    const presentedContext = browser.contexts.get(presentation?.canvas);
    const drawCountAfterCommit = presentedContext?.drawImageCalls.length ?? 0;

    commit.patch?.undo();
    const drawCountAfterUndo = presentedContext?.drawImageCalls.length ?? 0;
    commit.patch?.redo();

    expect(commit.dirtyRegion).toEqual({ height: 40, width: 90, x: 80, y: 80 });
    expect(commit.patch).toBeDefined();
    for (const draw of presentedContext?.drawImageCalls.slice(-2) ?? []) {
      expect(draw[0]).toMatchObject({ height: 40, width: 90 });
    }
    expect(drawCountAfterUndo).toBeGreaterThan(drawCountAfterCommit);
    expect(presentedContext?.drawImageCalls.length).toBeGreaterThan(
      drawCountAfterUndo
    );
    expect(runtime.getPresentation(target.id)?.canvas).toBe(
      presentation?.canvas
    );
    expect(browser.encodes).toEqual([]);
  });

  test("composites translucent Hard Round dabs separately", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 50, y: 50 },
      settings,
      surface,
      target,
    });

    stroke.append([{ x: 55, y: 50 }]);
    stroke.commit();

    const context = browser.contexts.get(
      runtime.getPresentation(target.id)?.canvas
    );

    expect(context?.arcs).toEqual([]);
    expect(context?.drawImageCalls.length).toBeGreaterThan(1);
  });

  test("captures the complete rotated sampled-tip dirty patch", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const commit = createRasterStroke({
      operation: "paint",
      point: { x: 50, y: 50 },
      settings: {
        ...settings,
        angle: 45,
        opacity: 1,
        tip: { kind: "sampled", sampleId: "pixel" },
      },
      surface,
      target,
    }).commit();

    expect(commit.dirtyRegion).toEqual({
      height: 58,
      width: 58,
      x: 71,
      y: 71,
    });
  });

  test("does not connect native Hard Round runs separated outside the target", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 10, y: 50 },
      settings: { ...settings, opacity: 1 },
      surface,
      target,
    });

    stroke.append([
      { x: -30, y: 50 },
      { x: 10, y: 70 },
    ]);
    stroke.commit();

    const context = browser.contexts.get(
      runtime.getPresentation(target.id)?.canvas
    );

    expect(context?.strokeCount).toBe(2);
  });

  test("notifies exact presentations when resident pixels change", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });
    const surface = runtime.resolveSurface(target);
    let presentationChanges = 0;
    const unsubscribe = runtime.subscribePresentation(target.id, () => {
      presentationChanges += 1;
    });

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const stroke = createRasterStroke({
      operation: "paint",
      point: { x: 50, y: 50 },
      settings,
      surface,
      target,
    });

    stroke.append([{ x: 55, y: 50 }]);
    expect(presentationChanges).toBe(2);

    stroke.cancel();
    expect(presentationChanges).toBe(3);

    unsubscribe();
  });

  test("uses destination-out for Eraser and restores only dirty pixels on cancel", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });

    const presentation = runtime.getPresentation(target.id);
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    const stroke = createRasterStroke({
      operation: "erase",
      point: { x: 25, y: 25 },
      settings,
      surface,
      target,
    });

    stroke.cancel();

    const presentedContext = browser.contexts.get(presentation?.canvas);

    expect(presentedContext?.compositeModes).toContain("destination-out");
    expect(presentedContext?.drawImageCalls.at(-1)?.slice(1)).toEqual([30, 30]);
    expect(runtime.getPresentation(target.id)?.canvas).toBe(
      presentation?.canvas
    );
    expect(browser.hotPathReadbacks).toEqual([]);
    expect(browser.encodes).toEqual([]);
  });

  test("renders every built-in through cached generated and sampled tips", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);

    await runtime.ensureSurface({
      height: target.pixelSize.height,
      id: target.id,
      src: "data:image/png;base64,existing",
      width: target.pixelSize.width,
    });
    const surface = runtime.resolveSurface(target);

    if (!surface) {
      throw new Error("Expected a prepared Canvas2D Raster surface");
    }

    for (const [index, preset] of RASTER_BRUSH_PRESETS.entries()) {
      const stroke = createRasterStroke({
        operation: "paint",
        point: { x: 20 + index * 5, y: 50 },
        settings: {
          ...preset.settings,
          color: "#3366FF",
          seed: 100 + index,
          tip: { ...preset.settings.tip },
        },
        surface,
        target,
      });

      stroke.append([{ x: 25 + index * 5, y: 50 }]);
      stroke.commit();
    }

    const presentedContext = browser.contexts.get(
      runtime.getPresentation(target.id)?.canvas
    );
    const tipCanvases = browser.createdCanvasSizes.filter(
      ({ height, width }) => height <= 64 && width <= 64
    );

    expect(presentedContext?.drawImageCalls.length).toBeGreaterThan(0);
    expect(presentedContext?.rotations.length).toBeGreaterThan(0);
    expect(tipCanvases.length).toBeLessThan(40);
    expect(browser.hotPathReadbacks).toEqual([]);
    expect(browser.encodes).toEqual([]);
  });

  test("caches generated and sampled tips by rendering inputs", () => {
    const browser = createFakeCanvasBrowser();
    const cache = createCanvas2dBrushTipCache(browser.capabilities);
    const generatedDab = {
      angle: 0,
      center: { x: 0, y: 0 },
      color: "#3366FF",
      flow: 1,
      hardness: 0.5,
      opacity: 1,
      roundness: 1,
      size: 24,
      tip: { kind: "round" as const },
    };
    const sampledDab = {
      ...generatedDab,
      tip: { kind: "sampled" as const, sampleId: "chalk" },
    };

    expect(cache.get(generatedDab)).toBe(cache.get(generatedDab));
    expect(cache.get(sampledDab)).toBe(cache.get(sampledDab));
    expect(cache.get(sampledDab)).not.toBe(cache.get(generatedDab));
    expect(browser.createdCanvasSizes).toEqual([
      { height: 64, width: 64 },
      { height: 12, width: 12 },
    ]);
  });
});

describe("Editor Raster surface injection", () => {
  test("routes soft and translucent strokes through the injected surface", () => {
    let resolveCount = 0;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => {
          resolveCount += 1;
          return createRasterOperationRecorder();
        },
      },
    });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,existing",
        width: 100,
      }),
      id: target.id,
    };

    editor.nodes.insert([node]);
    editor.tools.setBrushSettings({ hardness: 0.5 }, "brush");
    editor.tools.setActive("brush");
    editor.tools.current.onNodePointerDown({
      node,
      point: { x: 2275, y: 2730 },
    });

    editor.tools.setBrushSettings({ hardness: 1, opacity: 0.5 }, "brush");
    const session = editor.tools.current.onNodePointerDown({
      node,
      point: { x: 2275, y: 2730 },
    });

    expect(resolveCount).toBe(2);
    session?.cancel();
  });

  test("reconciles retained Raster targets through editor mount and dispose", () => {
    const retainedTargets: string[][] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => null,
        retainTargets: (targetIds) => {
          retainedTargets.push([...targetIds]);
        },
      },
    });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,existing",
        width: 100,
      }),
      id: target.id,
    };

    editor.mount();
    editor.nodes.insert([node]);
    editor.nodes.delete(node.id);
    editor.dispose();

    expect(retainedTargets).toContainEqual([node.id]);
    expect(retainedTargets.at(-1)).toEqual([]);
  });

  test("preserves resident pixels across editor deactivate and remount", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const editor = new Editor({ rasterSurface: runtime });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,existing",
        width: 100,
      }),
      id: target.id,
    };

    editor.nodes.insert([node]);
    const presentation = await runtime.ensureSurface({
      height: 100,
      id: node.id,
      src: node.src,
      width: 100,
    });
    editor.mount();
    editor.dispose();
    editor.mount();

    expect(runtime.getPresentation(node.id)?.canvas).toBe(presentation.canvas);

    editor.dispose();
  });

  test("routes an existing single-payload image stroke through the injected surface", async () => {
    const recorder = createRasterOperationRecorder();
    let resolvedTarget: RasterTarget | null = null;
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: (nextTarget) => {
          resolvedTarget = structuredClone(nextTarget);
          return recorder;
        },
      },
    });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,existing",
        width: 100,
      }),
      id: target.id,
    };

    editor.nodes.insert([node]);
    editor.tools.setActive("brush");
    editor.document.markSaved();
    const session = editor.tools.current.onNodePointerDown({
      node,
      point: { x: 2275, y: 2730 },
    });

    expect(session).not.toBeNull();
    await session?.complete({ point: { x: 2285, y: 2730 } });

    expect(resolvedTarget).toEqual({
      bounds: { height: 100, width: 100, x: 0, y: 0 },
      id: target.id,
      pixelSize: { height: 100, width: 100 },
      writableBounds: { height: 100, width: 100, x: 0, y: 0 },
      writablePolygon: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
    });
    expect(recorder.commits).toHaveLength(1);
    expect(recorder.commits[0]?.context).toMatchObject({
      operation: "paint",
      target: { id: target.id },
    } satisfies Partial<RasterStrokeContext>);
  });

  test("records one Brush dirty patch that Undo and Redo apply exactly", async () => {
    const patchActions: string[] = [];
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => ({
          beginStroke: (context: RasterStrokeContext) => ({
            applyDabs: () => undefined,
            cancel: () => undefined,
            commit: () => ({
              dirtyRegion: { height: 12, width: 18, x: 20, y: 24 },
              patch: {
                redo: () => patchActions.push("redo"),
                undo: () => patchActions.push("undo"),
              },
              targetId: context.target.id,
            }),
          }),
        }),
      },
    });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,existing",
        width: 100,
      }),
      id: target.id,
    };

    editor.nodes.insert([node]);
    editor.tools.setActive("brush");
    editor.document.markSaved();
    const revisionBeforeStroke = editor.history.getNumUndos();
    const session = editor.tools.current.onNodePointerDown({
      node,
      point: { x: 2275, y: 2730 },
    });

    await session?.complete({ point: { x: 2285, y: 2730 } });

    expect(editor.history.getNumUndos()).toBe(revisionBeforeStroke + 1);
    expect(editor.document.isDirty).toBe(true);
    expect(patchActions).toEqual([]);
    expect(editor.history.undo()).toBe(true);
    expect(editor.document.isDirty).toBe(false);
    expect(patchActions).toEqual(["undo"]);
    expect(editor.history.redo()).toBe(true);
    expect(editor.document.isDirty).toBe(true);
    expect(patchActions).toEqual(["undo", "redo"]);
  });

  test("restores a Frame-created Raster on the same resident Canvas after Undo and Redo", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const editor = new Editor({ rasterSurface: runtime });
    const frame = {
      ...createDefaultArtboardNode(),
      height: 100,
      id: "frame",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      width: 100,
    };

    editor.mount();
    editor.nodes.insert([frame]);
    editor.selection.select(frame.id);
    editor.tools.setActive("brush");
    await editor.tools
      .dispatchCanvasPointerDown({ point: { x: 40, y: 40 } })
      ?.complete({ point: { x: 60, y: 40 } });

    const raster = editor.nodes.all.find((node) => node.type === "image");
    const canvas = raster
      ? runtime.getPresentation(raster.id)?.canvas
      : undefined;

    expect(canvas).toBeDefined();
    expect(editor.history.undo()).toBe(true);
    expect(editor.tools.active).toBe("brush");
    editor.tools.setActive("eraser");
    expect(editor.history.redo()).toBe(true);
    expect(editor.tools.active).toBe("eraser");
    expect(editor.nodes.activeLayerId).toBe(raster?.id);
    expect(runtime.getPresentation(raster?.id || "missing")?.canvas).toBe(
      canvas
    );

    editor.dispose();
  });

  test("Undo cancels an active Frame-created Raster before reading history", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const editor = new Editor({ rasterSurface: runtime });
    const frame = {
      ...createDefaultArtboardNode(),
      height: 100,
      id: "frame",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      width: 100,
    };

    editor.getState().loadNodes([frame]);
    editor.history.reset();
    editor.selection.select(frame.id);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: 40, y: 40 },
    });

    await session?.ready;
    expect(editor.nodes.all.some((node) => node.type === "image")).toBe(true);

    expect(editor.history.undo()).toBe(false);
    expect(editor.nodes.all).toEqual([frame]);

    editor.dispose();
  });

  test("async persistence excludes an uncommitted Frame-created Raster", async () => {
    const browser = createFakeCanvasBrowser();
    const runtime = createCanvas2dRasterRuntime(browser.capabilities);
    const editor = new Editor({ rasterSurface: runtime });
    const frame = {
      ...createDefaultArtboardNode(),
      height: 100,
      id: "frame",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      width: 100,
    };

    editor.getState().loadNodes([frame]);
    editor.history.reset();
    editor.selection.select(frame.id);
    editor.tools.setActive("brush");
    const session = editor.tools.dispatchCanvasPointerDown({
      point: { x: 40, y: 40 },
    });

    await session?.ready;
    expect(editor.nodes.all.some((node) => node.type === "image")).toBe(true);

    const contents = await editor.document.serializeAsync();
    const serialized = { nodes: getSnapshotNodes(parsePunchFile(contents)) };

    expect(serialized.nodes).toEqual([frame]);
    session?.cancel();
    editor.dispose();
  });

  test("asynchronously serializes the latest committed resident Raster revision", async () => {
    const latestSource = "data:image/png;base64,bGF0ZXN0LXBpeGVscw==";
    const editor = new Editor({
      rasterSurface: {
        resolveSurface: () => ({
          beginStroke: (context: RasterStrokeContext) => ({
            applyDabs: () => undefined,
            cancel: () => undefined,
            commit: () => ({
              dirtyRegion: { height: 8, width: 8, x: 20, y: 20 },
              targetId: context.target.id,
            }),
          }),
        }),
        snapshotSurfaceAsync: async () => ({
          height: 100,
          src: latestSource,
          width: 100,
        }),
      },
    });
    const node = {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,c3RhbGU=",
        width: 100,
      }),
      id: target.id,
    };

    editor.nodes.insert([node]);
    editor.tools.setActive("brush");
    const session = editor.tools.current.onNodePointerDown({
      node,
      point: { x: 2275, y: 2730 },
    });
    await session?.complete({ point: { x: 2285, y: 2730 } });

    const contents = await editor.document.serializeAsync();
    const serialized = { nodes: getSnapshotNodes(parsePunchFile(contents)) };
    const reopened = new Editor();

    reopened.document.load(contents);

    expect(serialized.nodes[0].src).toBe(latestSource);
    expect(reopened.nodes.get(target.id)?.src).toBe(latestSource);
    expect(await editor.document.export()).toContain(latestSource);
  });

  test("durable serialization preserves the retained Canvas behind Crop", async () => {
    const snapshotRegions: Array<{
      height: number;
      width: number;
      x: number;
      y: number;
    }> = [];
    const editor = new Editor({
      rasterSurface: {
        getSurfaceGeometry: () => ({
          bounds: { height: 100, width: 100, x: 0, y: 0 },
          pixelSize: { height: 100, width: 100 },
        }),
        resolveSurface: () => null,
        snapshotSurfaceAsync: (_targetId, region) => {
          snapshotRegions.push(region);
          return Promise.resolve({
            height: region.height,
            src: "data:image/png;base64,cmV0YWluZWQ=",
            width: region.width,
          });
        },
      },
    });
    const cropped = {
      ...createDefaultImageNode({
        height: 50,
        src: "data:image/png;base64,c3RhbGU=",
        width: 100,
      }),
      baseHeight: 100,
      baseWidth: 100,
      height: 50,
      id: target.id,
      width: 100,
    };

    editor.getState().loadNodes([cropped]);

    const contents = await editor.document.serializeAsync();
    const serialized = { nodes: getSnapshotNodes(parsePunchFile(contents)) };

    expect(snapshotRegions).toEqual([{ height: 100, width: 100, x: 0, y: 0 }]);
    expect(serialized.nodes[0]).toMatchObject({
      baseHeight: 100,
      baseWidth: 100,
      baseX: 0,
      baseY: 0,
      height: 50,
      width: 100,
    });
  });
});
