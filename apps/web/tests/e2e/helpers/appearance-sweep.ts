import { expect, type Page } from "@playwright/test";
import { setViewport } from "./editor";
import { decodePng } from "./png";

// Shared probes for the appearance pixel sweeps: center the viewport on a
// world point, project world points to the screen, read rendered pixels, and
// rasterize an artboard export the way PNG export does.

export const ZOOM_LADDER = [1, 0.5, 0.35, 0.21, 0.1, 0.05, 0.01];
export const MIN_RESOLVABLE_DEVICE_PX = 4;
export const CHANNEL_TOLERANCE = 48;

interface Point {
  x: number;
  y: number;
}

export const observePoint = async (
  page: Page,
  artboardId: string,
  world: Point
) => {
  const hitTarget = await page.evaluate((point) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    if (!editor) throw new Error("Cannot pick without an editor");
    return editor.selection.getNodeIdAtPoint(point);
  }, world);
  const screen = await toScreen(page, world);
  const canvasPixel = await readPixel(page, screen);
  const [exportPixel] = await readExportPixels(page, artboardId, [world]);
  return { canvasPixel, exportPixel, hitTarget, screen };
};

export const centerOn = async (page: Page, point: Point, zoom: number) => {
  const host = await page.evaluate(() => {
    const rect = window.__PUNCHPRESS_EDITOR__?.hostRef?.getBoundingClientRect();

    if (!rect?.width || !rect.height)
      throw new Error("Missing canvas viewport");
    return { height: rect.height, width: rect.width };
  });

  await setViewport(page, {
    x: point.x - host.width / (2 * zoom),
    y: point.y - host.height / (2 * zoom),
    zoom,
  });
  await page.evaluate(async () => {
    for (let index = 0; index < 3; index += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
};

export const toScreen = (page: Page, world: Point) => {
  return page.evaluate((point) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const viewer = editor?.viewerRef;
    const host = editor?.hostRef?.getBoundingClientRect();

    if (!(editor && viewer && host)) {
      throw new Error("Expected viewport projection");
    }

    return {
      x: host.left + (point.x - viewer.getScrollLeft()) * editor.viewport.zoom,
      y: host.top + (point.y - viewer.getScrollTop()) * editor.viewport.zoom,
    };
  }, world);
};

export const readPixel = async (page: Page, screen: Point) => {
  const viewport = page.viewportSize();
  if (
    !(Number.isFinite(screen.x) && Number.isFinite(screen.y)) ||
    (viewport &&
      (screen.x < 0 ||
        screen.y < 0 ||
        screen.x >= viewport.width ||
        screen.y >= viewport.height))
  ) {
    throw new Error(`Pixel outside viewport at ${screen.x}, ${screen.y}`);
  }
  const clip = { height: 3, width: 3, x: screen.x - 1, y: screen.y - 1 };

  // A first capture forces pending raster; the second is asserted.
  await page.screenshot({ clip });

  const image = decodePng(await page.screenshot({ clip }));
  const center =
    (Math.floor(image.height / 2) * image.width + Math.floor(image.width / 2)) *
    4;

  return [image.data[center], image.data[center + 1], image.data[center + 2]];
};

export const expectColor = (
  actual: number[],
  expected: readonly number[],
  label: string,
  tolerance = CHANNEL_TOLERANCE
) => {
  if (
    actual.length !== 3 ||
    expected.length !== 3 ||
    ![...actual, ...expected, tolerance].every(Number.isFinite) ||
    tolerance < 0
  ) {
    throw new Error(
      `${label}: expected two complete RGB samples and a finite tolerance`
    );
  }
  const delta = Math.max(
    ...actual.map((channel, index) => Math.abs(channel - expected[index]))
  );

  expect
    .soft(
      delta,
      `${label}: got rgb(${actual.join(", ")}), expected rgb(${expected.join(", ")})`
    )
    .toBeLessThanOrEqual(tolerance);
};

// Rasterizes the artboard's SVG export through an <img> into a canvas at
// `scale` device pixels per unit, as PNG export does, and reads the colors at
// world points.
export const readExportPixels = (
  page: Page,
  artboardId: string,
  points: readonly Point[],
  scale = 1
) => {
  if (!points.length || !(Number.isFinite(scale) && scale > 0)) {
    throw new Error("Expected export samples at a positive scale");
  }
  return page.evaluate(
    async ({ artboardId: id, points: samples, scale: factor }) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const board = editor?.nodes.get(id);
      if (!editor || board?.type !== "artboard")
        throw new Error(`Missing artboard ${id}`);
      const svg = await editor.document.exportSelectedArtboardSvg(id);

      if (!svg) {
        throw new Error("Expected artboard export");
      }

      const image = new Image();

      image.src = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml" })
      );
      try {
        await image.decode();
      } finally {
        URL.revokeObjectURL(image.src);
      }

      const canvas = document.createElement("canvas");

      canvas.width = image.width * factor;
      canvas.height = image.height * factor;

      const context = canvas.getContext("2d", { willReadFrequently: true });

      if (!context) throw new Error("Missing export canvas context");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      return samples.map((point) => {
        const x = Math.floor((point.x - board.transform.x) * factor);
        const y = Math.floor((point.y - board.transform.y) * factor);
        if (!(x >= 0 && x < canvas.width && y >= 0 && y < canvas.height)) {
          throw new Error(
            `Pixel outside artboard ${id} at ${point.x}, ${point.y}`
          );
        }
        const [r, g, b] = context.getImageData(x, y, 1, 1).data;
        return [r, g, b];
      });
    },
    { artboardId, points, scale }
  );
};

export const expectExportParity = async (
  page: Page,
  artboardId: string,
  samples: readonly { point: Point; color: readonly number[]; name: string }[],
  dpr: number
) => {
  const exported = await readExportPixels(
    page,
    artboardId,
    samples.map((sample) => sample.point),
    dpr
  );

  for (const [index, sample] of samples.entries()) {
    await centerOn(page, sample.point, 1);

    const canvas = await readPixel(page, await toScreen(page, sample.point));

    expectColor(
      exported[index],
      sample.color,
      `export DPR ${dpr} ${sample.name}`
    );
    expectColor(
      canvas,
      exported[index],
      `canvas vs export DPR ${dpr} ${sample.name}`
    );
  }
};
