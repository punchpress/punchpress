import { expect, test } from "bun:test";
import { readDesignPreview } from "@punchpress/desktop-ipc/design-preview";
import { createDefaultImageNode, Editor } from "@punchpress/engine";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";

const png = Uint8Array.fromBase64(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII="
);

test("native save restores loose art, negative positions and the selected thumbnail", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: -6000, y: 0 });
  const first = editor.nodes.all[0].id;
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const second = editor.nodes.all[1].id;
  editor.nodes.addShape({ x: 6500, y: 300 });
  editor.nodes.update(second, { background: "#223344", locked: true });
  expect(editor.document.design.coverFrameId).toBe(first);
  editor.document.markSaved();
  editor.document.design.setCover(second);
  expect(editor.document.isDirty).toBe(true);
  const bytes = await editor.document.design.save("Example", async (svg) => {
    expect(svg).toContain("#223344");
    return png;
  });
  expect(await readDesignPreview(new Blob([new Uint8Array(bytes)]))).toEqual(
    png.buffer
  );
  const reopened = new Editor();
  await reopened.document.design.load(bytes);
  expect(reopened.document.isDirty).toBe(false);
  expect(reopened.document.design.coverFrameId).toBe(second);
  expect(reopened.nodes.all).toHaveLength(3);
  expect(reopened.nodes.all[0].transform.x).toBe(-6000);
  expect(reopened.nodes.all[1]).toMatchObject({
    background: "#223344",
    locked: true,
  });
  expect(reopened.nodes.all[2].parentId).toBe(editor.nodes.all[2].parentId);
  reopened.nodes.update(second, { locked: false });
  reopened.selection.set([second]);
  reopened.nodes.deleteSelected();
  expect(reopened.document.design.coverFrameId).toBe(first);
});

test("blank designs can be edited and a truncated archive leaves the canvas intact", async () => {
  const editor = new Editor();
  const bytes = await editor.document.design.save("Blank");
  await editor.document.design.load(bytes);
  expect(editor.document.design.coverFrameId).toBeUndefined();
  editor.nodes.addShape({ x: 200, y: 150 });
  await expect(
    editor.document.design.load(bytes.slice(0, 20))
  ).rejects.toThrow();
  expect(editor.nodes.all).toHaveLength(1);
  expect(editor.document.isDirty).toBe(true);
});

test("a painted layer mask and comments survive a native save", async () => {
  const editor = new Editor();
  editor.nodes.addShape({ x: 300, y: 150 });
  const shape = editor.nodes.all[0];
  editor.nodes.update(shape.id, {
    mask: {
      assetId: null,
      bounds: { height: 1, width: 1, x: 0, y: 0 },
      density: 1,
      enabled: true,
      feather: 0,
      linked: false,
      placement: [1, 0, 0, 1, 0, 0],
      outside: 0,
      src: "data:image/png;base64," + png.toBase64(),
    },
  });
  const thread = editor.collaboration.postComment(
    { type: "point", x: 42, y: 35 },
    "Keep this <mask> & artwork"
  );
  const bytes = await editor.document.design.save("Masked");
  const reopened = new Editor();
  const result = await reopened.document.design.load(bytes);
  expect(result.externalVisualEdits).toHaveLength(0);
  expect(reopened.nodes.get(shape.id)?.mask?.src).toBe(
    "data:image/png;base64," + png.toBase64()
  );
  expect(reopened.collaboration.getThreadComments(thread)).toEqual(
    editor.collaboration.getThreadComments(thread)
  );
});

test("reordering frames keeps the original cover", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  editor.nodes.addArtboard({ x: 5200, y: 0 });
  const [first, second] = editor.nodes.all;
  editor.getState().loadNodes([second, first]);
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Reorder")
  );
  expect(reopened.nodes.all[0].id).toBe(second.id);
  expect(reopened.document.design.coverFrameId).toBe(first.id);
});

test("renaming a layer preserves imported image bytes even with a padded editing surface", async () => {
  const browser = createFakeCanvasBrowser();
  const runtime = createCanvas2dRasterRuntime(browser.capabilities);
  const editor = new Editor({ rasterSurface: runtime });
  const src = "data:image/png;base64," + png.toBase64();
  const node = { ...createDefaultImageNode({ height: 1, width: 1 }), src };
  editor.getState().loadNodes([node]);
  await runtime.ensureSurface({
    height: 2,
    width: 2,
    id: node.id,
    src,
    sourceBounds: { x: 0, y: 0, width: 1, height: 1 },
  });
  editor.nodes.update(node.id, { name: "Renamed" });
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Photo")
  );
  expect(reopened.nodes.get(node.id)).toMatchObject({ name: "Renamed", src });
});

test("sending a smaller selection strips earlier renders only in the delivery copy", async () => {
  const editor = new Editor();
  for (const x of [0, 5000]) {
    editor.nodes.addArtboard({ x, y: 0 });
    editor.nodes.update(editor.selection.id!, { width: 1, height: 1 });
  }
  const frameIds = editor.nodes.all.map((node) => node.id);
  const deliver = (ids: string[], rendered: string[]) =>
    editor.document.design.save("Batch", undefined, {
      frameIds: ids,
      render: async (frame) => {
        rendered.push(frame.id);
        return png;
      },
    });
  const rendered: string[] = [];
  const all = await deliver(frameIds, rendered);
  expect(rendered).toEqual(frameIds);
  await editor.document.design.load(all);
  const reused: string[] = [];
  const one = await deliver([frameIds[1]], reused);
  await deliver(frameIds, reused);
  expect(reused).toEqual([]);
  expect(editor.document.isDirty).toBe(false);
  await editor.document.design.load(one);
  const missing: string[] = [];
  await deliver(frameIds, missing);
  expect(missing).toEqual([frameIds[0]]);
  expect(editor.nodes.all).toHaveLength(2);
});

test("native save keeps reused frames, changed frames and comments at one checkpoint", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  editor.nodes.addArtboard({ x: 5000, y: 0 });
  const [first, second] = editor.nodes.all;
  editor.nodes.renameLayer(first.id, "First");
  await editor.document.design.save("Deck");
  editor.nodes.renameLayer(second.id, "Second");

  const saving = editor.document.design.save("Deck");
  editor.nodes.renameLayer(first.id, "First revised");
  editor.nodes.renameLayer(second.id, "Second revised");
  const thread = editor.collaboration.postComment(
    { type: "point", x: 100, y: 100 },
    "After save"
  );

  const reopened = new Editor();
  await reopened.document.design.load(await saving);
  expect(reopened.nodes.get(first.id)?.name).toBe("First");
  expect(reopened.nodes.get(second.id)?.name).toBe("Second");
  expect(reopened.collaboration.getThreadComments(thread)).toEqual([]);

  await reopened.document.design.load(
    await editor.document.design.save("Deck")
  );
  expect(reopened.nodes.get(first.id)?.name).toBe("First revised");
  expect(reopened.nodes.get(second.id)?.name).toBe("Second revised");
  expect(reopened.collaboration.getThreadComments(thread)).toEqual(
    editor.collaboration.getThreadComments(thread)
  );
});

test("a comment posted while rendering the preview reaches the next saved design", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  let thread = "";
  const first = await editor.document.design.save("Proof", async () => {
    thread = editor.collaboration.postComment(
      { type: "point", x: 50, y: 80 },
      "Check the title"
    );
    return png;
  });
  const reopened = new Editor();
  await reopened.document.design.load(first);
  expect(reopened.collaboration.getThreadComments(thread)).toHaveLength(0);
  await reopened.document.design.load(
    await editor.document.design.save("Proof", async () => png)
  );
  expect(reopened.collaboration.getThreadComments(thread)).toHaveLength(1);
});

test("incremental native save reuses unchanged cover previews and skips re-rendering after save", async () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const first = editor.nodes.all[0].id;
  editor.nodes.addArtboard({ x: 5200, y: 0 });
  const second = editor.nodes.all[1].id;

  let previewCalls = 0;
  const renderPreview = async () => {
    previewCalls += 1;
    return png;
  };

  await editor.document.design.save("Deck", renderPreview);
  expect(previewCalls).toBe(1);

  editor.nodes.update(second, { background: "#112233" });
  const secondSave = await editor.document.design.save("Deck", renderPreview);
  expect(previewCalls).toBe(1);
  expect(
    await readDesignPreview(new Blob([new Uint8Array(secondSave)]))
  ).toEqual(png.buffer);

  editor.nodes.update(first, { background: "#445566" });
  await editor.document.design.save("Deck", renderPreview);
  expect(previewCalls).toBe(2);
});

test("editor.unmount detaches container without discarding raster checkpoint queue", () => {
  const editor = new Editor();
  let disposed = false;
  const originalDispose = editor.rasterCheckpoints.dispose.bind(
    editor.rasterCheckpoints
  );
  editor.rasterCheckpoints.dispose = () => {
    disposed = true;
    originalDispose();
  };

  editor.mount();
  editor.unmount();
  expect(disposed).toBe(false);

  editor.dispose();
  expect(disposed).toBe(true);
});

test("shared parsed font cache avoids re-reading font bytes across multiple editor tabs", async () => {
  const fontBytes = await Bun.file(
    new URL(
      import.meta
        .resolve("@fontsource/source-sans-pro/files/source-sans-pro-all-400-normal.woff")
    )
  ).arrayBuffer();

  let loaderCalls = 0;
  const sharedLoader = async () => {
    loaderCalls += 1;
    return fontBytes.slice(0);
  };

  const tabA = new Editor();
  const tabB = new Editor();
  tabA.nodes.fonts.setBytesLoader(sharedLoader);
  tabB.nodes.fonts.setBytesLoader(sharedLoader);

  const descriptor = {
    family: "SharedCacheFont",
    fullName: "SharedCacheFont Regular",
    postscriptName: "SharedCacheFont-Regular",
    style: "Regular",
  };

  const fontA = await tabA.fonts.loadFontForExport(descriptor);
  const fontB = await tabB.fonts.loadFontForExport(descriptor);

  expect(loaderCalls).toBe(1);
  expect(fontA).toBe(fontB);
  tabA.dispose();
  tabB.dispose();
});
