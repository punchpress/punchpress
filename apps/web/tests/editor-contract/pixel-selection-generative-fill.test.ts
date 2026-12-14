import { describe, expect, test } from "bun:test";
import type { PixelSelectionEditRequest } from "@punchpress/engine";
import { createPixelScene } from "./pixel-selection-scene";

const SELECTION = { height: 2, width: 3, x: 10, y: 20 };

// A plane-sized opaque red result.
const createResultPng = () =>
  new Blob(
    [
      JSON.stringify({
        data: Array.from({ length: 200 * 100 }, () => [255, 0, 0, 255]).flat(),
        height: 100,
        width: 200,
      }),
    ],
    { type: "image/png" }
  );

const createDeferredHost = () => {
  const requests: PixelSelectionEditRequest[] = [];
  const requested = Promise.withResolvers<PixelSelectionEditRequest>();
  const response = Promise.withResolvers<Blob>();

  return {
    host: {
      editSelection: (request: PixelSelectionEditRequest) => {
        requests.push(request);
        requested.resolve(request);
        return response.promise;
      },
    },
    requested: requested.promise,
    requests,
    resolve: (png: Blob) => response.resolve(png),
  };
};

const getFrameChildren = (editor) =>
  editor.nodes.all.filter((node) => node.parentId === "frame");

describe("Generative Fill on the Pixel Selection", () => {
  test("applies the masked result as a new Raster over the selection", async () => {
    const deferred = createDeferredHost();
    const { editor, log } = createPixelScene({
      pixelSelectionHost: deferred.host,
    });
    editor.pixelSelection.selectRect(SELECTION);

    const pending = editor.pixelSelection.requestEdit("a red balloon");
    await deferred.requested;
    expect(deferred.requests[0]).toMatchObject({
      planeId: "frame",
      prompt: "a red balloon",
      rect: SELECTION,
    });
    deferred.resolve(createResultPng());

    expect(await pending).toBe("applied");
    const [, result] = getFrameChildren(editor);
    expect({
      height: result.height,
      name: result.name,
      width: result.width,
      x: result.transform.x,
      y: result.transform.y,
    }).toEqual({
      height: 2,
      name: "Generative Fill: a red balloon",
      width: 3,
      x: 110,
      y: 70,
    });
    expect(Array.from(log.encoded.at(-1)?.data.slice(0, 4) ?? [])).toEqual([
      255, 0, 0, 255,
    ]);
  });

  test("drops a result that arrives after the selection changed", async () => {
    const deferred = createDeferredHost();
    const { editor } = createPixelScene({
      pixelSelectionHost: deferred.host,
    });
    editor.pixelSelection.selectRect(SELECTION);

    const pending = editor.pixelSelection.requestEdit("sky");
    await deferred.requested;
    editor.pixelSelection.selectRect({ height: 5, width: 5, x: 0, y: 0 });
    deferred.resolve(createResultPng());

    expect(await pending).toBe("stale");
    expect(getFrameChildren(editor)).toHaveLength(1);
  });

  test("applyEdit with an outdated revision inserts nothing", async () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const revision = editor.pixelSelection.current?.revision;
    editor.pixelSelection.selectRect({ height: 5, width: 5, x: 0, y: 0 });

    expect(
      await editor.pixelSelection.applyEdit(createResultPng(), {
        name: "late",
        revision,
      })
    ).toBe(false);
    expect(getFrameChildren(editor)).toHaveLength(1);
  });

  test("an aborted request reports cancelled and inserts nothing", async () => {
    const deferred = createDeferredHost();
    const { editor } = createPixelScene({
      pixelSelectionHost: deferred.host,
    });
    editor.pixelSelection.selectRect(SELECTION);
    const controller = new AbortController();

    const pending = editor.pixelSelection.requestEdit("sky", {
      signal: controller.signal,
    });
    await deferred.requested;
    controller.abort();
    deferred.resolve(createResultPng());

    expect(await pending).toBe("cancelled");
    expect(getFrameChildren(editor)).toHaveLength(1);
  });
});
