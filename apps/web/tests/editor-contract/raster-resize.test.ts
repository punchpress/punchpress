import { describe, expect, test } from "bun:test";
import {
  createDefaultImageNode,
  Editor,
  getPixelGridTarget,
  MAX_RASTER_CROP_AREA,
  MAX_RASTER_CROP_DIMENSION,
} from "@punchpress/engine";

describe("Raster resize", () => {
  test("locks the aspect ratio by default and exposes a public toggle", () => {
    const editor = new Editor();
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);

    expect(editor.raster.isAspectRatioLocked(node.id)).toBe(true);
    expect(editor.raster.setAspectRatioLocked(node.id, false)).toBe(true);
    expect(editor.raster.isAspectRatioLocked(node.id)).toBe(false);
    expect(editor.raster.setAspectRatioLocked("missing", false)).toBe(false);
  });

  test("publishes integer geometry and pixels as one asynchronous history step", async () => {
    let releaseResample = () => undefined;
    let pixels = "before";
    const resampleReady = new Promise<void>((resolve) => {
      releaseResample = resolve;
    });
    const rasterSurface = {
      resampleSurface: async (request) => {
        expect(request).toMatchObject({
          pixelSize: { height: 77, width: 121 },
          targetId: "raster",
        });
        await resampleReady;
        return {
          redo: () => {
            pixels = "after";
          },
          undo: () => {
            pixels = "before";
          },
        };
      },
      resolveSurface: () => null,
    };
    const editor = new Editor({ rasterSurface });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);
    editor.raster.setAspectRatioLocked(node.id, false);
    const completion = editor.raster.resize(node.id, {
      height: 76.6,
      width: 120.7,
    });

    expect(editor.nodes.get(node.id)).toMatchObject({ height: 60, width: 80 });
    expect(editor.raster.getResizeState(node.id)).toEqual({
      phase: "resampling",
      targetHeight: 77,
      targetWidth: 121,
    });

    releaseResample();
    expect(await completion).toBe(true);
    expect(editor.nodes.get(node.id)).toMatchObject({
      baseHeight: 77,
      baseWidth: 121,
      height: 77,
      pixelHeight: 77,
      pixelWidth: 121,
      width: 121,
    });
    expect(pixels).toBe("after");
    expect(editor.raster.getResizeState(node.id)).toBeNull();

    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 60, width: 80 });
    expect(pixels).toBe("before");
    expect(editor.history.undo()).toBe(false);

    expect(editor.history.redo()).toBe(true);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 77, width: 121 });
    expect(pixels).toBe("after");
  });

  test("rolls back geometry and interactivity when resampling fails", async () => {
    const rasterSurface = {
      resampleSurface: () =>
        Promise.reject(new Error("fixture resample failed")),
      resolveSurface: () => null,
    };
    const editor = new Editor({ rasterSurface });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);

    expect(await editor.raster.resize(node.id, { width: 120 })).toBe(false);
    expect(editor.nodes.get(node.id)).toMatchObject({
      height: 60,
      width: 80,
    });
    expect(editor.raster.getResizeState(node.id)).toBeNull();
    expect(editor.history.undo()).toBe(false);
  });

  test("treats an unchanged resize commit as a clean no-op", async () => {
    let resampleCount = 0;
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: () => {
          resampleCount += 1;
          return Promise.resolve({
            redo: () => undefined,
            undo: () => undefined,
          });
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);
    const session = editor.raster.beginResize(node.id);

    expect(await editor.raster.commitResize(session)).toBe(false);
    expect(editor.selection.preview.drag).toBeNull();
    expect(resampleCount).toBe(0);
    expect(editor.history.undo()).toBe(false);
  });

  test("bounds resize allocation by the shared finite Raster limits", async () => {
    const requests: Array<{ pixelSize: { height: number; width: number } }> =
      [];
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: (nextRequest) => {
          requests.push(nextRequest);
          return Promise.resolve({
            redo: () => undefined,
            undo: () => undefined,
          });
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);
    editor.raster.setAspectRatioLocked(node.id, false);

    expect(
      await editor.raster.resize(node.id, {
        height: MAX_RASTER_CROP_DIMENSION,
        width: MAX_RASTER_CROP_DIMENSION,
      })
    ).toBe(true);
    expect(requests[0]?.pixelSize.width).toBeLessThanOrEqual(
      MAX_RASTER_CROP_DIMENSION
    );
    expect(requests[0]?.pixelSize.height).toBeLessThanOrEqual(
      MAX_RASTER_CROP_DIMENSION
    );
    expect(
      (requests[0]?.pixelSize.width ?? 0) * (requests[0]?.pixelSize.height ?? 0)
    ).toBeLessThanOrEqual(MAX_RASTER_CROP_AREA);
  });

  test("keeps proportional allocation rounding below the area ceiling", async () => {
    const requests: Array<{ pixelSize: { height: number; width: number } }> =
      [];
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: (request) => {
          requests.push(request);
          return Promise.resolve({
            redo: () => undefined,
            undo: () => undefined,
          });
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 1589, width: 2352 }),
      id: "raster",
      pixelHeight: 1543,
      pixelWidth: 3830,
    };

    editor.getState().loadNodes([node]);
    editor.raster.setAspectRatioLocked(node.id, false);
    await editor.raster.resize(node.id, { height: 13_318, width: 11_535 });

    expect(
      (requests[0]?.pixelSize.width ?? 0) * (requests[0]?.pixelSize.height ?? 0)
    ).toBeLessThanOrEqual(MAX_RASTER_CROP_AREA);
  });

  test("keeps handle resize transient until one post-gesture resample", async () => {
    const requests: unknown[] = [];
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: (request) => {
          requests.push(request);
          return Promise.resolve({
            redo: () => undefined,
            undo: () => undefined,
          });
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 100,
        y: 100,
      },
    };

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    const frame = editor.nodes.getTransformFrame(node.id);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: frame?.bounds.minX ?? 0,
        y: frame?.bounds.minY ?? 0,
      },
      direction: [1, 1],
      nodeId: node.id,
    });

    expect(
      editor.selection.transform.updateResize(session, { scale: 1.5 })
    ).toEqual([node.id]);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 60, width: 80 });
    expect(
      editor.selection.preview.drag?.resize?.transformFrame.bounds
    ).toMatchObject({
      height: 90,
      width: 120,
    });

    expect(await editor.selection.transform.commitResize(session)).toEqual([
      node.id,
    ]);
    expect(requests).toHaveLength(1);
    expect(editor.nodes.get(node.id)).toMatchObject({
      height: 90,
      pixelHeight: 90,
      pixelWidth: 120,
      width: 120,
    });
  });

  test("hides the active Raster pixel grid for preview and resampling", async () => {
    let releaseResample = () => undefined;
    const resampleReady = new Promise<void>((resolve) => {
      releaseResample = resolve;
    });
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: async () => {
          await resampleReady;
          return { redo: () => undefined, undo: () => undefined };
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    const frame = editor.nodes.getTransformFrame(node.id);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: frame?.bounds.minX ?? 0,
        y: frame?.bounds.minY ?? 0,
      },
      direction: [1, 1],
      nodeId: node.id,
    });

    expect(getPixelGridTarget(editor)?.sourceNodeId).toBe(node.id);
    editor.selection.transform.updateResize(session, { scale: 1.5 });
    expect(getPixelGridTarget(editor)).toBeNull();

    const completion = editor.selection.transform.commitResize(session);
    expect(getPixelGridTarget(editor)).toBeNull();
    releaseResample();
    await completion;
    expect(getPixelGridTarget(editor)?.sourceNodeId).toBe(node.id);
  });

  test("allows unlocked handles to resize Raster axes independently", async () => {
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: async () => ({
          redo: () => undefined,
          undo: () => undefined,
        }),
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 100,
        y: 100,
      },
    };

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.raster.setAspectRatioLocked(node.id, false);
    const frame = editor.nodes.getTransformFrame(node.id);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: frame?.bounds.minX ?? 0,
        y: (frame?.bounds.minY ?? 0) + (frame?.bounds.height ?? 0) / 2,
      },
      handle: "e",
      nodeId: node.id,
    });

    expect(session).not.toBeNull();
    editor.selection.transform.updateResize(session, {
      pointCanvas: {
        x: (frame?.bounds.maxX ?? 0) + 40,
        y: (frame?.bounds.minY ?? 0) + (frame?.bounds.height ?? 0) / 2,
      },
      preview: true,
    });
    expect(
      editor.selection.preview.drag?.resize?.transformFrame.bounds
    ).toMatchObject({
      height: 60,
      width: 120,
    });

    expect(await editor.selection.transform.commitResize(session)).toEqual([
      node.id,
    ]);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 60, width: 120 });
  });

  test("temporarily preserves Raster aspect ratio while Shift-resizing an unlocked corner", async () => {
    const editor = new Editor({
      rasterSurface: {
        resampleSurface: async () => ({
          redo: () => undefined,
          undo: () => undefined,
        }),
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 100,
        y: 100,
      },
    };

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.raster.setAspectRatioLocked(node.id, false);
    const frame = editor.nodes.getTransformFrame(node.id);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: {
        x: frame?.bounds.minX ?? 0,
        y: frame?.bounds.minY ?? 0,
      },
      handle: "se",
      nodeId: node.id,
    });

    expect(session).not.toBeNull();
    editor.selection.transform.updateResize(session, {
      pointCanvas: {
        x: (frame?.bounds.maxX ?? 0) + 40,
        y: (frame?.bounds.maxY ?? 0) + 10,
      },
      preserveAspectRatio: true,
      preview: true,
    });
    expect(
      editor.selection.preview.drag?.resize?.transformFrame.bounds
    ).toMatchObject({
      height: 90,
      width: 120,
    });

    expect(await editor.selection.transform.commitResize(session)).toEqual([
      node.id,
    ]);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 90, width: 120 });
  });

  test("supersedes an in-flight resize without publishing stale geometry", async () => {
    const releases: Array<() => void> = [];
    const cancelled: string[] = [];
    const editor = new Editor({
      rasterSurface: {
        cancelResample: (nodeId) => cancelled.push(nodeId),
        resampleSurface: async () => {
          await new Promise<void>((resolve) => releases.push(resolve));
          return { redo: () => undefined, undo: () => undefined };
        },
        resolveSurface: () => null,
      },
    });
    const node = {
      ...createDefaultImageNode({ height: 60, width: 80 }),
      id: "raster",
    };

    editor.getState().loadNodes([node]);
    const first = editor.raster.resize(node.id, { width: 120 });
    const second = editor.raster.resize(node.id, { width: 100 });

    expect(cancelled).toEqual([node.id]);
    releases[0]?.();
    releases[1]?.();
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 75, width: 100 });
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(node.id)).toMatchObject({ height: 60, width: 80 });
    expect(editor.history.undo()).toBe(false);
  });
});
