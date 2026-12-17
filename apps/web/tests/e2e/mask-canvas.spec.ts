import { expect, type Page, test } from "@playwright/test";
import { createDefaultShapeNode, PERF_COUNTERS } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { observePoint } from "./helpers/appearance-sweep";
import {
  getLayerRows,
  getSelectionSnapshot,
  gotoEditor,
  loadDocument,
  setViewport,
} from "./helpers/editor";
import { decodePng, encodePngDataUrl } from "./helpers/png";
import { MASK_SCENE_NODES } from "./mask-scene";

const RED = [255, 0, 0];
const GREEN_FILL = encodePngDataUrl(40, 40, () => [0, 255, 0, 255]);

const at = (x: number, y: number) => ({
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  x,
  y,
});

const image = (
  id: string,
  x: number,
  size: number,
  src: string,
  extra = {}
) => ({
  height: size,
  id,
  mimeType: "image/png",
  name: id,
  opacity: 1,
  parentId: "root",
  src,
  transform: at(x, 0),
  type: "image",
  visible: true,
  width: size,
  ...extra,
});

// Screen pixels at 100% zoom with the document origin at a fixed offset.
const open = async (page: Page, nodes: unknown[]) => {
  await gotoEditor(page);
  await loadDocument(page, createPunchFileFromNodes(nodes as never));
  await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));
  await setViewport(page, { x: -360, y: -200, zoom: 1 });
};

const settle = (page: Page) =>
  page.evaluate(async () => {
    for (let index = 0; index < 3; index += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });

// RGB of the canvas at document points, from one screenshot.
const readCanvas = async (
  page: Page,
  points: readonly (readonly [number, number])[]
) => {
  await settle(page);
  const view = await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const host = editor?.hostRef?.getBoundingClientRect();
    const zoom = editor?.viewport.zoom ?? 1;

    return {
      x: (host?.left ?? 0) - (editor?.viewerRef?.getScrollLeft() ?? 0) * zoom,
      y: (host?.top ?? 0) - (editor?.viewerRef?.getScrollTop() ?? 0) * zoom,
      zoom,
    };
  });
  const shot = decodePng(await page.screenshot());

  return points.map(([x, y]) => {
    const offset =
      (Math.round(view.y + y * view.zoom) * shot.width +
        Math.round(view.x + x * view.zoom)) *
      4;
    return [...shot.data.subarray(offset, offset + 3)];
  });
};

test(
  "a painted reveal shows the layer only inside, and disabling shows all of it",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      image(
        "photo",
        0,
        200,
        encodePngDataUrl(200, 200, () => [255, 0, 0, 255])
      ),
    ]);
    const [background] = await readCanvas(page, [[400, 100]]);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.selection.select("photo");
      editor?.appearance.masks.add("hide");
      editor?.tools.setBrushSettings({ color: "#FFFFFF", size: 30 }, "brush");
    });
    await page.keyboard.press("b");
    const origin = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const host = editor?.hostRef?.getBoundingClientRect();
      return {
        x: (host?.left ?? 0) - (editor?.viewerRef?.getScrollLeft() ?? 0),
        y: (host?.top ?? 0) - (editor?.viewerRef?.getScrollTop() ?? 0),
      };
    });
    await page.mouse.move(origin.x + 60, origin.y + 100);
    await page.mouse.down();
    await page.mouse.move(origin.x + 140, origin.y + 100, { steps: 10 });
    await page.mouse.up();

    expect(
      await readCanvas(page, [
        [100, 100],
        [100, 30],
        [180, 180],
      ])
    ).toEqual([RED, background, background]);

    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.appearance.masks.set(
        { enabled: false },
        "photo"
      )
    );

    expect(
      await readCanvas(page, [
        [100, 100],
        [100, 30],
        [180, 180],
      ])
    ).toEqual([RED, RED, RED]);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.appearance.masks.set({ enabled: true }, "photo");
      editor?.appearance.masks.view("photo");
    });

    // Mask view: the mask alone, white where revealed, black where hidden.
    expect(
      await readCanvas(page, [
        [100, 100],
        [100, 30],
      ])
    ).toEqual([
      [255, 255, 255],
      [0, 0, 0],
    ]);
  }
);

test(
  "a clip group shows its texture only inside the base",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      // Opaque blue on the left half, clear on the right.
      image(
        "base",
        0,
        100,
        encodePngDataUrl(100, 100, (x) =>
          x < 50 ? [0, 0, 255, 255] : [0, 0, 0, 0]
        )
      ),
      image(
        "texture",
        0,
        200,
        encodePngDataUrl(200, 200, () => [255, 0, 0, 255]),
        {
          clipped: true,
        }
      ),
    ]);
    const [background] = await readCanvas(page, [[400, 100]]);

    expect(
      await readCanvas(page, [
        [25, 50],
        [75, 50],
        [150, 150],
      ])
    ).toEqual([RED, background, background]);

    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.appearance.masks.toggleClipping(["texture"])
    );

    expect(
      await readCanvas(page, [
        [25, 50],
        [75, 50],
        [150, 150],
      ])
    ).toEqual([RED, RED, RED]);
  }
);

const board = (width: number, height: number) => ({
  background: "#ffffff",
  height,
  id: "board",
  locked: false,
  name: "Board",
  opacity: 1,
  parentId: "root",
  transform: at(0, 0),
  type: "artboard",
  visible: true,
  width,
});

// At 100%: the largest channel difference between the canvas and the
// artboard's PNG export, inside the artboard's 1 px outline.
const getExportDifference = async (
  page: Page,
  size: { height: number; width: number }
) => {
  await settle(page);
  const origin = await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const host = editor?.hostRef?.getBoundingClientRect();

    return {
      x: Math.round(
        (host?.left ?? 0) - (editor?.viewerRef?.getScrollLeft() ?? 0)
      ),
      y: Math.round(
        (host?.top ?? 0) - (editor?.viewerRef?.getScrollTop() ?? 0)
      ),
    };
  });
  const { height, width } = size;
  const exported = await page.evaluate(
    async ({ height, width }) => {
      const svg =
        await window.__PUNCHPRESS_EDITOR__?.document.exportSelectedArtboardSvg(
          "board"
        );
      const image = new Image();

      image.src = URL.createObjectURL(
        new Blob([svg ?? ""], { type: "image/svg+xml" })
      );
      await image.decode();

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context?.drawImage(image, 0, 0);
      return [...(context?.getImageData(0, 0, width, height).data ?? [])];
    },
    { height, width }
  );
  const shot = decodePng(await page.screenshot());
  let worst = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const canvasOffset = ((origin.y + y) * shot.width + origin.x + x) * 4;
      const exportOffset = (y * width + x) * 4;

      for (let channel = 0; channel < 3; channel += 1) {
        worst = Math.max(
          worst,
          Math.abs(
            exported[exportOffset + channel] - shot.data[canvasOffset + channel]
          )
        );
      }
    }
  }

  return worst;
};

test(
  "the canvas matches PNG export for every mask case at 100%",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(
      page,
      MASK_SCENE_NODES.map((node) =>
        node.id === "board" ? { ...node, background: "#ffffff" } : node
      )
    );
    await setViewport(page, { x: -360, y: -140, zoom: 1 });

    expect(
      await getExportDifference(page, { height: 100, width: 340 })
    ).toBeLessThanOrEqual(2);
  }
);

test(
  "a Hide All vector mask hides its layer, faded by density",
  { tag: ["@raster"] },
  async ({ page }) => {
    const hideAll = (density: number) => ({
      vectorMask: {
        contours: [],
        density,
        enabled: true,
        feather: 0,
        fillRule: "nonzero",
        invert: false,
        linked: true,
        placement: null,
      },
    });

    await open(page, [
      board(110, 60),
      image("hidden", 10, 40, GREEN_FILL, {
        ...hideAll(1),
        parentId: "board",
        transform: at(10, 10),
      }),
      image("faded", 60, 40, GREEN_FILL, {
        ...hideAll(0.5),
        parentId: "board",
        transform: at(60, 10),
      }),
    ]);
    await setViewport(page, { x: -360, y: -140, zoom: 1 });

    expect(
      await readCanvas(page, [
        [30, 30],
        [80, 30],
      ])
    ).toEqual([
      [255, 255, 255],
      [127, 255, 127],
    ]);
    expect(
      await getExportDifference(page, { height: 60, width: 110 })
    ).toBeLessThanOrEqual(2);
  }
);

// Outside = 255 and a fully revealed plane: the mask changes nothing, so no
// seam shows where the plane's bounds land mid-pixel, and the feather (in a
// mask space scaled 3×) reaches far enough that the edges do not darken.
test(
  "a feathered Reveal All mask leaves its layer whole at a fractional zoom",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      board(140, 140),
      image("edge", 50, 40, GREEN_FILL, {
        mask: {
          assetId: null,
          bounds: { height: 20, width: 20, x: 10, y: 10 },
          density: 1,
          enabled: true,
          feather: 4,
          linked: true,
          outside: 255,
          placement: null,
          src: encodePngDataUrl(20, 20, () => [0, 0, 0, 255]),
        },
        parentId: "board",
        // Scaled 3× about its center: document 10..130.
        transform: { rotation: 0, scaleX: 3, scaleY: 3, x: 50, y: 50 },
      }),
    ]);
    await setViewport(page, { x: -100, y: -100, zoom: 2.37 });

    const points: [number, number][] = [];

    for (let y = 13; y <= 127; y += 0.5) {
      for (let x = 13; x <= 127; x += 0.5) {
        points.push([x, y]);
      }
    }

    const pixels = await readCanvas(page, points);
    const worst = Math.max(
      ...pixels.map(([r, g, b]) =>
        Math.max(Math.abs(r), Math.abs(g - 255), Math.abs(b))
      )
    );

    expect(worst).toBeLessThanOrEqual(2);
  }
);

test(
  "an unlinked mask stays put while its layer's drag previews",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      image(
        "photo",
        0,
        100,
        encodePngDataUrl(100, 100, () => [255, 0, 0, 255]),
        {
          mask: {
            assetId: null,
            bounds: { height: 20, width: 20, x: 0, y: 0 },
            density: 1,
            enabled: true,
            feather: 0,
            linked: false,
            outside: 0,
            placement: [1, 0, 0, 1, 40, 40],
            src: encodePngDataUrl(20, 20, () => [0, 0, 0, 255]),
          },
        }
      ),
    ]);
    const [background] = await readCanvas(page, [[300, 300]]);

    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.preview.setDrag({
        delta: { x: 30, y: 0 },
        effectiveNodeIdSet: new Set(["photo"]),
        nodeIdSet: new Set(["photo"]),
        nodeIds: ["photo"],
      })
    );

    expect(
      await readCanvas(page, [
        [50, 50],
        [80, 50],
      ])
    ).toEqual([RED, background]);
  }
);

test(
  "a masked layer follows its group's resize preview",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      {
        id: "art",
        name: "art",
        opacity: 1,
        parentId: "root",
        transform: at(0, 0),
        type: "group",
        visible: true,
      },
      image(
        "photo",
        0,
        100,
        encodePngDataUrl(100, 100, () => [255, 0, 0, 255]),
        {
          mask: {
            assetId: null,
            bounds: { height: 20, width: 20, x: 0, y: 0 },
            density: 1,
            enabled: true,
            feather: 0,
            linked: true,
            outside: 255,
            placement: null,
            src: encodePngDataUrl(20, 20, () => [0, 0, 0, 0]),
          },
          parentId: "art",
        }
      ),
    ]);
    const [background] = await readCanvas(page, [[300, 300]]);

    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.preview.setDrag({
        effectiveNodeIdSet: new Set(["photo"]),
        nodeIdSet: new Set(["art", "photo"]),
        nodeIds: ["art"],
        resize: { anchorCanvas: { x: 0, y: 0 }, scale: 2 },
      })
    );

    expect(
      await readCanvas(page, [
        [30, 30],
        [50, 50],
        [150, 150],
      ])
    ).toEqual([background, RED, RED]);
  }
);

test(
  "a clipped layer in mask view shows its mask past the base",
  { tag: ["@raster"] },
  async ({ page }) => {
    await open(page, [
      image(
        "base",
        0,
        100,
        encodePngDataUrl(100, 100, (x) =>
          x < 50 ? [0, 0, 255, 255] : [0, 0, 0, 0]
        )
      ),
      image(
        "texture",
        0,
        100,
        encodePngDataUrl(100, 100, () => [255, 0, 0, 255]),
        {
          clipped: true,
          mask: {
            assetId: null,
            bounds: { height: 20, width: 20, x: 0, y: 0 },
            density: 1,
            enabled: true,
            feather: 0,
            linked: true,
            outside: 255,
            placement: null,
            src: encodePngDataUrl(20, 20, () => [0, 0, 0, 0]),
          },
        }
      ),
    ]);
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.appearance.masks.view("texture")
    );

    expect(
      await readCanvas(page, [
        [75, 50],
        [10, 10],
      ])
    ).toEqual([
      [255, 255, 255],
      [0, 0, 0],
    ]);
  }
);

// More distinct leaves than the decoded-image allowance must settle, not
// evict and re-decode each other forever.
test(
  "a masked group of many vector leaves stops repainting once decoded",
  { tag: ["@raster"] },
  async ({ page }) => {
    const leaves = Array.from({ length: 70 }, (_, index) => ({
      ...createDefaultShapeNode("polygon"),
      appearance: {
        fills: [
          {
            enabled: true,
            id: "fill",
            opacity: 1,
            paint: {
              color: `#${(index * 3).toString(16).padStart(2, "0")}0000`,
              kind: "solid",
            },
          },
        ],
        strokes: [],
      },
      height: 10,
      id: `leaf-${index}`,
      parentId: "group",
      transform: at((index % 10) * 12, Math.floor(index / 10) * 12),
      width: 10,
    }));

    await open(page, [
      {
        id: "group",
        name: "Group",
        opacity: 1,
        parentId: "root",
        transform: at(0, 0),
        type: "group",
        visible: true,
      },
      ...leaves,
    ]);
    await page.evaluate(() => {
      window.__PUNCHPRESS_PERF__?.setHudOpen(true);
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.selection.select("group");
      editor?.appearance.masks.add("hide");
      editor?.appearance.masks.set({ density: 0.5 }, "group");
    });

    const getCompositePaintCount = () =>
      page.evaluate((counterKey) => {
        const frames =
          window.__PUNCHPRESS_PERF__?.getLiveFramesSnapshot?.() ?? [];

        return frames.reduce(
          (total, frame) => total + (frame.counters?.[counterKey] ?? 0),
          0
        );
      }, PERF_COUNTERS.renderCompositePaint);

    await expect.poll(getCompositePaintCount).toBeGreaterThan(0);

    const idlePaints = await page.evaluate(async (counterKey) => {
      const readPaintCount = () => {
        const frames =
          window.__PUNCHPRESS_PERF__?.getLiveFramesSnapshot?.() ?? [];

        return frames.reduce(
          (total, frame) => total + (frame.counters?.[counterKey] ?? 0),
          0
        );
      };
      const waitFrames = async (count: number) => {
        for (let index = 0; index < count; index += 1) {
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => resolve());
          });
        }
      };

      let previous = readPaintCount();

      for (let attempt = 0; attempt < 30; attempt += 1) {
        await waitFrames(4);
        const current = readPaintCount();

        if (current === previous) {
          break;
        }

        previous = current;
      }

      const before = readPaintCount();

      await waitFrames(30);
      return readPaintCount() - before;
    }, PERF_COUNTERS.renderCompositePaint);

    expect(idlePaints).toBe(0);
  }
);

test(
  "a click passes through a hidden photo but its Layers thumbnail still edits the mask",
  { tag: ["@layers", "@selection"] },
  async ({ page }) => {
    await open(page, [
      { ...board(300, 200), transform: at(40, -10) },
      image("back", 100, 160, GREEN_FILL, { parentId: "board" }),
      image(
        "front",
        100,
        160,
        encodePngDataUrl(40, 40, () => [255, 0, 0, 255]),
        { parentId: "board" }
      ),
    ]);
    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.selection.select("front");
      await editor?.appearance.masks.add("hide");
      editor?.selection.clear();
    });

    const { screen, ...observed } = await observePoint(page, "board", {
      x: 180,
      y: 80,
    });
    expect(observed).toEqual({
      canvasPixel: [0, 255, 0],
      exportPixel: [0, 255, 0],
      hitTarget: "back",
    });
    await page.mouse.click(screen.x, screen.y);
    expect((await getSelectionSnapshot(page)).selectedNodeIds).toEqual([
      "back",
    ]);
    await expect
      .poll(async () =>
        (await getLayerRows(page)).filter((row) => row.selected || row.active)
      )
      .toEqual([{ id: "back", selected: true, active: true }]);

    await page
      .locator('[data-layer-row-id="front"] [data-layer-thumbnail="mask"]')
      .click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.__PUNCHPRESS_EDITOR__?.appearance.masks.getTarget()
        )
      )
      .toEqual({ nodeId: "front", part: "mask" });
  }
);
