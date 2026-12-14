import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  disableSnapping,
  gotoEditor,
  loadDocument,
  setViewport,
} from "./helpers/editor";

const createRasterDocument = (src: string, inArtboard: boolean) =>
  createPunchFileFromNodes([
    ...(inArtboard
      ? [
          {
            background: "#ffffff",
            height: 60,
            id: "frame",
            locked: false,
            name: "Frame",
            parentId: "root",
            transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 120, y: 100 },
            type: "artboard",
            visible: true,
            width: 80,
          },
        ]
      : []),
    {
      assetId: "asset-raster-resize",
      baseHeight: 60,
      baseWidth: 80,
      baseX: 0,
      baseY: 0,
      height: 60,
      id: "raster-resize",
      mimeType: "image/png",
      name: "Resizable Raster",
      opacity: 1,
      parentId: inArtboard ? "frame" : "root",
      pixelHeight: 60,
      pixelWidth: 80,
      src,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 120,
        y: 100,
      },
      type: "image",
      visible: true,
      width: 80,
    },
  ] as never);

const setupRaster = async (page, { inArtboard = false, zoom = 8 } = {}) => {
  await gotoEditor(page);
  const src = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = 80;
    canvas.height = 60;
    context?.fillRect(0, 0, 80, 60);
    return canvas.toDataURL("image/png");
  });

  await loadDocument(page, createRasterDocument(src, inArtboard));
  await page.evaluate(() => {
    window.__PUNCHPRESS_EDITOR__?.selection.select("raster-resize");
  });
  await setViewport(page, { x: 0, y: 0, zoom });
  await page.evaluate((scale) => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor?.viewport.setInteracting(false);
    editor?.getState().setViewport({ x: 0, y: 0, zoom: scale });
  }, zoom);
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.getState().viewport.zoom
      )
    )
    .toBe(zoom);
  await expect(
    page.locator('[data-testid="raster-resident-canvas"] canvas')
  ).toBeVisible();
};

test(
  "publishes square Raster pixels and a new backing Canvas after resize",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page);

    const before = await page.evaluate(() => {
      const presentation =
        window.__PUNCHPRESS_EDITOR__?.rasterSurface?.getPresentation?.(
          "raster-resize"
        );

      return presentation
        ? {
            height: presentation.canvas.height,
            width: presentation.canvas.width,
          }
        : null;
    });

    expect(before).toEqual({ height: 60, width: 80 });
    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.raster.setAspectRatioLocked("raster-resize", false);
      await editor?.raster.resize("raster-resize", { height: 75, width: 120 });
    });

    const committed = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const node = editor?.nodes.get("raster-resize");
      const presentation =
        editor?.rasterSurface?.getPresentation?.("raster-resize");

      return {
        canvas: presentation
          ? {
              height: presentation.canvas.height,
              width: presentation.canvas.width,
            }
          : null,
        node: node
          ? {
              height: node.height,
              pixelHeight: node.pixelHeight,
              pixelWidth: node.pixelWidth,
              width: node.width,
            }
          : null,
      };
    });

    expect(committed).toEqual({
      canvas: { height: 75, width: 120 },
      node: { height: 75, pixelHeight: 75, pixelWidth: 120, width: 120 },
    });
    const grid = page.locator('[data-pixel-grid-node-id="raster-resize"]');
    await expect(grid).toHaveAttribute("data-pixel-grid-cell-height", "1");
    await expect(grid).toHaveAttribute("data-pixel-grid-cell-width", "1");

    const persisted = await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const serialized = await editor?.document.serializeAsync();

      if (!(editor && serialized)) {
        throw new Error("Expected a serialized resized Raster");
      }

      const { records } = JSON.parse(serialized);
      const node = records.find((record) => record.id === "raster-resize");
      const savedSource = records.find((record) => record.id === node.assetId)
        .props.src;
      const image = new Image();

      image.src = savedSource;
      await image.decode();
      const exported = await editor.document.export();

      editor.document.load(serialized);
      editor.selection.select("raster-resize");
      return {
        exportIncludesCommittedPixels: exported.includes(savedSource),
        naturalHeight: image.naturalHeight,
        naturalWidth: image.naturalWidth,
        pixelHeight: node.pixelHeight,
        pixelWidth: node.pixelWidth,
      };
    });

    expect(persisted).toEqual({
      exportIncludesCommittedPixels: true,
      naturalHeight: 75,
      naturalWidth: 120,
      pixelHeight: 75,
      pixelWidth: 120,
    });
    await expect
      .poll(() =>
        page.evaluate(() => {
          const presentation =
            window.__PUNCHPRESS_EDITOR__?.rasterSurface?.getPresentation?.(
              "raster-resize"
            );

          return presentation
            ? {
                height: presentation.canvas.height,
                width: presentation.canvas.width,
              }
            : null;
        })
      )
      .toEqual({ height: 75, width: 120 });
  }
);

test(
  "pairs Width and Height on one row with a trailing aspect lock",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page);

    const dimensions = page.getByRole("group", { name: "Image dimensions" });
    const width = dimensions.getByRole("slider", { name: "Image width" });
    const height = dimensions.getByRole("slider", { name: "Image height" });
    const lock = dimensions.getByRole("button", {
      name: "Unlock image aspect ratio",
    });

    await expect(width).toBeVisible();
    await expect(height).toBeVisible();
    await expect(lock).toBeVisible();

    const [widthBox, heightBox, lockBox] = await Promise.all(
      [width, height, lock].map((locator) => locator.boundingBox())
    );
    const middle = (box) => (box ? box.y + box.height / 2 : Number.NaN);

    expect(Math.abs(middle(widthBox) - middle(heightBox))).toBeLessThan(1);
    expect(Math.abs(middle(widthBox) - middle(lockBox))).toBeLessThan(1);
    expect(widthBox?.x ?? 0).toBeLessThan(heightBox?.x ?? 0);
    expect(heightBox?.x ?? 0).toBeLessThan(lockBox?.x ?? 0);
  }
);

test(
  "Shift preserves aspect ratio while handle-resizing an unlocked Raster",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page);
    await setViewport(page, { x: 0, y: 0, zoom: 4 });
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.viewport.setInteracting(false);
      editor?.getState().setViewport({ x: 0, y: 0, zoom: 4 });
    });
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__PUNCHPRESS_EDITOR__?.getState().viewport.zoom
        )
      )
      .toBe(4);

    await page
      .getByRole("button", { name: "Unlock image aspect ratio" })
      .click();
    await expect(
      page.getByRole("button", { name: "Lock image aspect ratio" })
    ).toBeVisible();

    const handle = page.locator(
      ".canvas-moveable .moveable-control.moveable-se"
    );
    const box = await handle.boundingBox();

    if (!box) {
      throw new Error("Expected the southeast Raster resize handle");
    }

    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    await page.keyboard.down("Shift");
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 160, start.y + 40, { steps: 12 });
    await page.mouse.up();
    await page.keyboard.up("Shift");

    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = window.__PUNCHPRESS_EDITOR__;
          const node = editor?.nodes.get("raster-resize");
          const canvas =
            editor?.rasterSurface?.getPresentation?.("raster-resize")?.canvas;

          return node && canvas
            ? {
                canvasHeight: canvas.height,
                canvasWidth: canvas.width,
                height: node.height,
                width: node.width,
              }
            : null;
        })
      )
      .toEqual({
        canvasHeight: 90,
        canvasWidth: 120,
        height: 90,
        width: 120,
      });
  }
);

test(
  "Shift+Option keeps the artwork at its preview size on release inside an artboard",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page, { inArtboard: true, zoom: 1.5 });
    await disableSnapping(page);
    const handle = page.locator(
      ".canvas-moveable .moveable-control.moveable-se"
    );
    const artwork = page.getByTestId("raster-resident-canvas");
    const box = await handle.boundingBox();
    const initial = await artwork.boundingBox();
    if (!(box && initial)) {
      throw new Error("Expected a selected image and resize handle");
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.keyboard.down("Shift");
    await page.keyboard.down("Alt");
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 24, y - 18, { steps: 6 });
    const preview = await artwork.boundingBox();
    expect(preview?.width).toBeCloseTo(initial.width - 48, 0);
    expect(preview?.height).toBeCloseTo(initial.height - 36, 0);
    expect(preview?.x).toBeCloseTo(initial.x + 24, 0);
    expect(preview?.y).toBeCloseTo(initial.y + 18, 0);
    const release = await artwork.evaluateHandle((element) => {
      const widths: number[] = [];
      const sample = () => {
        const canvas = element.querySelector(
          "canvas[data-raster-source-canvas]"
        );
        widths.push(canvas?.getBoundingClientRect().width ?? 0);
        frame = requestAnimationFrame(sample);
      };
      let frame = requestAnimationFrame(sample);
      return () => {
        cancelAnimationFrame(frame);
        return widths;
      };
    });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.up("Shift");
    await expect(
      artwork.locator("canvas[data-raster-source-canvas]")
    ).toHaveAttribute("width", "48");
    const widths = await release.evaluate(async (stop) => {
      await new Promise(requestAnimationFrame);
      return stop();
    });
    expect([...new Set(widths)]).toEqual([preview?.width]);
    expect(await artwork.boundingBox()).toEqual(preview);
  }
);

test(
  "keeps a rotated Raster preview aligned with its resize frame",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page);
    await setViewport(page, { x: 0, y: 0, zoom: 2 });
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.viewport.setInteracting(false);
      editor?.getState().setViewport({ x: 0, y: 0, zoom: 2 });
      editor?.nodes.update("raster-resize", {
        transform: { rotation: 35 },
      });
    });
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__PUNCHPRESS_EDITOR__?.getState().viewport.zoom
        )
      )
      .toBe(2);
    await page
      .getByRole("button", { name: "Unlock image aspect ratio" })
      .click();

    const handle = page.locator(
      ".canvas-moveable .moveable-control.moveable-se"
    );
    const handleBox = await handle.boundingBox();

    if (!handleBox) {
      throw new Error("Expected the southeast Raster resize handle");
    }

    const start = {
      x: handleBox.x + handleBox.width / 2,
      y: handleBox.y + handleBox.height / 2,
    };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 120, start.y + 30, { steps: 12 });

    const frameBox = await page
      .locator(".canvas-single-selection")
      .boundingBox();
    const rasterBox = await page
      .locator('[data-node-id="raster-resize"]')
      .boundingBox();

    expect(frameBox).not.toBeNull();
    expect(rasterBox).not.toBeNull();
    expect.soft(rasterBox?.x).toBeCloseTo(frameBox?.x ?? 0, 0);
    expect.soft(rasterBox?.y).toBeCloseTo(frameBox?.y ?? 0, 0);
    expect.soft(rasterBox?.width).toBeCloseTo(frameBox?.width ?? 0, 0);
    expect.soft(rasterBox?.height).toBeCloseTo(frameBox?.height ?? 0, 0);

    await page.mouse.up();
  }
);

test(
  "disables Raster resize controls and delays the Resizing status",
  { tag: ["@raster"] },
  async ({ page }) => {
    await setupRaster(page);

    const lock = page.getByRole("button", {
      name: "Unlock image aspect ratio",
    });
    const width = page.getByRole("slider", { name: "Image width" });
    const height = page.getByRole("slider", { name: "Image height" });

    await expect(lock).toHaveAttribute("data-pressed", "");
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const runtime = editor?.rasterSurface;

      if (!(editor && runtime?.resampleSurface)) {
        throw new Error("Expected a resample-capable Raster runtime");
      }

      const original = runtime.resampleSurface.bind(runtime);
      let release = () => undefined;
      const delayed = new Promise<void>((resolve) => {
        release = resolve;
      });

      window.__PUNCHPRESS_RELEASE_RASTER_RESIZE__ = release;
      runtime.resampleSurface = async (request) => {
        await delayed;
        return await original(request);
      };
      window.__PUNCHPRESS_RASTER_RESIZE_COMPLETION__ = editor.raster.resize(
        "raster-resize",
        { width: 120 }
      );
    });

    await expect(width).toHaveAttribute("aria-disabled", "true");
    await expect(height).toHaveAttribute("aria-disabled", "true");
    await expect(lock).toBeDisabled();
    await expect(page.getByText("Resizing…")).toHaveCount(0);
    await expect(page.getByText("Resizing…")).toBeVisible({ timeout: 500 });
    await expect(page.locator("[data-image-resize-status]")).toBeVisible();

    await page.evaluate(async () => {
      window.__PUNCHPRESS_RELEASE_RASTER_RESIZE__?.();
      await window.__PUNCHPRESS_RASTER_RESIZE_COMPLETION__;
    });
    await expect(width).not.toHaveAttribute("aria-disabled", "true");
    await expect(height).not.toHaveAttribute("aria-disabled", "true");
    await expect(lock).toBeEnabled();
    await expect(page.getByText("Resizing…")).toHaveCount(0);
  }
);
