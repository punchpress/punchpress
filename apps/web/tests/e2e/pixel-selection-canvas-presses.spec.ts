import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";

const RASTER_ID = "pressed-raster";
const ORIGIN = { x: 320, y: 220 };

// A 256 px red Raster at world (320, 220), shown at zoom 1.
const openRasterDocument = async (page: Page) => {
  await gotoEditor(page);
  const src = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = 256;
    canvas.height = 256;
    if (context) {
      context.fillStyle = "#d94a2b";
      context.fillRect(0, 0, 256, 256);
    }
    return canvas.toDataURL("image/png");
  });

  await loadDocument(
    page,
    createPunchFileFromNodes([
      {
        assetId: "asset-pressed-raster",
        height: 256,
        id: RASTER_ID,
        mimeType: "image/png",
        name: "Painted",
        opacity: 1,
        parentId: "root",
        src,
        transform: { rotation: 0, scaleX: 1, scaleY: 1, ...ORIGIN },
        type: "image",
        visible: true,
        width: 256,
      },
    ] as never)
  );
  await resetViewport(page);
  await setViewport(page, { x: 0, y: 0, zoom: 1 });
  await page.evaluate(
    (id) => window.__PUNCHPRESS_EDITOR__?.selection.select(id),
    RASTER_ID
  );

  const box = await page
    .locator(
      `[data-node-id="${RASTER_ID}"] [data-testid="raster-resident-canvas"] canvas`
    )
    .boundingBox();

  if (!box) {
    throw new Error("Expected the resident Raster canvas bounds");
  }

  return (x: number, y: number) => ({ x: box.x + x, y: box.y + y });
};

const readSelection = (page: Page) =>
  page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    return {
      lassoOpen: Boolean(editor?.tools.current.hasActiveSession?.()),
      pathEditingNodeId: editor?.tools.pathEditing.nodeId ?? null,
      rect: editor?.pixelSelection.getMask()?.rect ?? null,
    };
  });

test(
  "clicking the start of a polygonal lasso over a Raster closes it once",
  { tag: ["@raster"] },
  async ({ page }) => {
    const at = await openRasterDocument(page);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.tools.setActive("lasso");
      editor?.tools.setSelectionToolSettings({ lassoKind: "polygonal" });
    });

    for (const [x, y] of [
      [40, 40],
      [140, 40],
      [140, 120],
      [40, 40],
    ]) {
      await page.mouse.click(at(x, y).x, at(x, y).y);
    }

    expect(await readSelection(page)).toEqual({
      lassoOpen: false,
      pathEditingNodeId: null,
      rect: { height: 80, width: 100, x: 40, y: 40 },
    });

    await page.mouse.click(at(180, 40).x, at(180, 40).y);
    await page.mouse.click(at(240, 40).x, at(240, 40).y);
    await page.mouse.dblclick(at(240, 100).x, at(240, 100).y);

    expect(await readSelection(page)).toEqual({
      lassoOpen: false,
      pathEditingNodeId: null,
      rect: { height: 60, width: 60, x: 180, y: 40 },
    });
  }
);

test(
  "with Color Range open, one click on a Raster samples one color and moves nothing",
  { tag: ["@raster"] },
  async ({ page }) => {
    const at = await openRasterDocument(page);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.tools.setActive("pointer");
      editor?.pixelSelection.colorRange.open();
    });
    await expect(
      page.getByRole("dialog", { name: "Color Range" })
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__PUNCHPRESS_EDITOR__?.pixelSelection.colorRange.state
              ?.status
        )
      )
      .toBe("ready");

    await page.mouse.move(at(100, 100).x, at(100, 100).y);
    await page.mouse.down();
    await page.mouse.move(at(160, 160).x, at(160, 160).y, { steps: 4 });
    await page.mouse.up();

    expect(
      await page.evaluate((id) => {
        const editor = window.__PUNCHPRESS_EDITOR__;

        return {
          colors: editor?.pixelSelection.colorRange.state?.colors.length,
          x: editor?.nodes.get(id)?.transform.x,
        };
      }, RASTER_ID)
    ).toEqual({ colors: 1, x: ORIGIN.x });
  }
);

test(
  "with Color Range open, the Hand tool samples instead of panning",
  { tag: ["@raster"] },
  async ({ page }) => {
    const at = await openRasterDocument(page);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.tools.setActive("hand");
      editor?.pixelSelection.colorRange.open();
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__PUNCHPRESS_EDITOR__?.pixelSelection.colorRange.state
              ?.status
        )
      )
      .toBe("ready");
    const viewportBefore = await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.viewport.getState()
    );

    await page.mouse.move(at(100, 100).x, at(100, 100).y);
    await page.mouse.down();
    await page.mouse.move(at(160, 160).x, at(160, 160).y, { steps: 4 });
    await page.mouse.up();

    expect(
      await page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__;

        return {
          colors: editor?.pixelSelection.colorRange.state?.colors.length,
          viewport: editor?.viewport.getState(),
        };
      })
    ).toEqual({ colors: 1, viewport: viewportBefore });
  }
);

test(
  "a right-button drag with the Marquee starts no selection",
  { tag: ["@raster"] },
  async ({ page }) => {
    const at = await openRasterDocument(page);

    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.tools.setActive("marquee")
    );
    await page.mouse.move(at(40, 40).x, at(40, 40).y);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(at(120, 120).x, at(120, 120).y, { steps: 4 });
    await page.mouse.up({ button: "right" });
    await page.keyboard.press("Escape");

    expect((await readSelection(page)).rect).toBeNull();
  }
);
