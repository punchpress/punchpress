import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  gotoEditor,
  loadDocument,
  serializeDocument,
  setViewport,
} from "./helpers/editor";
import { changedPixelRatio, type ScreenFrame } from "./helpers/frame-pixels";
import { observeDrag } from "./helpers/observe-drag";

const RASTER_ID = "space-pan-presentation-raster";
const RASTER_SIZE = 720;
const ZOOM = 28.24;

test.use({
  deviceScaleFactor: 2,
  viewport: { height: 1206, width: 1460 },
});

test(
  "keeps imported Raster pixels coherent when a Space-pan compositor frame is stale",
  { tag: ["@raster", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    const src = await createCheckerSource(page);

    await loadDocument(page, createRasterDocument(src));
    await page.evaluate((nodeId) => {
      window.__PUNCHPRESS_EDITOR__?.selection.select(nodeId);
    }, RASTER_ID);
    await setViewport(
      page,
      await page.evaluate(
        ({ size, zoom }) => {
          const editor = window.__PUNCHPRESS_EDITOR__;
          const host = editor?.hostRef?.getBoundingClientRect();

          if (!(editor && host)) {
            throw new Error("Expected editor viewport");
          }

          return {
            x: size / 2 - host.width / (2 * zoom),
            y: size / 2 - host.height / (2 * zoom),
            zoom,
          };
        },
        { size: RASTER_SIZE, zoom: ZOOM }
      )
    );

    const host = page.locator(".canvas-host");
    const exactRaster = page.locator(
      `[data-node-id="${RASTER_ID}"] canvas[data-raster-exact-backing="true"]`
    );
    const samplingSurface = page.locator(
      `[data-node-id="${RASTER_ID}"] [data-raster-sampling]`
    );
    const pixelGrid = page.locator('[data-pixel-grid-kind="raster"]');

    await expect(exactRaster).toBeVisible();
    await expect(pixelGrid).toBeVisible();
    await expect(samplingSurface).toHaveAttribute(
      "data-raster-sampling",
      "exact"
    );
    const textureProbeInstalled = await installDelayedRasterUploadProbe(page);
    const hostBox = await host.boundingBox();

    if (!hostBox) {
      throw new Error("Expected canvas host");
    }

    const beforeDocument = await serializeDocument(page);
    const start = {
      x: hostBox.x + hostBox.width / 2,
      y: hostBox.y + hostBox.height / 2,
    };
    const region = {
      x: hostBox.x + hostBox.width * 0.1,
      y: hostBox.y + hostBox.height * 0.1,
      width: hostBox.width * 0.8,
      height: hostBox.height * 0.8,
    };
    let splitPublicationObserved = false;
    const frames = await observeDrag(
      page,
      async () => {
        await page.keyboard.down("Space");
        await expect(host).toHaveAttribute("data-panning", "true");
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();

        try {
          for (let frame = 0; frame < 120; frame += 1) {
            const phase = frame / 8;

            if (frame > 0 && frame % 30 === 0) {
              await page.keyboard.down("Space");
            }
            if (frame === 60 && textureProbeInstalled) {
              await page.evaluate(() => {
                (
                  window as typeof window & {
                    __PUNCHPRESS_DELAY_RASTER_UPLOADS__?: number;
                  }
                ).__PUNCHPRESS_DELAY_RASTER_UPLOADS__ = 8;
              });
            }

            await page.mouse.move(
              start.x + Math.sin(phase) * 300,
              start.y + Math.sin(frame / 10) * 250
            );
            await page.evaluate(
              async (count) => {
                for (let index = 0; index < count; index += 1) {
                  await new Promise((resolve) =>
                    requestAnimationFrame(resolve)
                  );
                }
              },
              frame === 60 ? 6 : 1
            );
          }
        } finally {
          await page.mouse.up();
          await page.keyboard.up("Space");
          splitPublicationObserved = await page.evaluate(() => {
            return Boolean(
              (
                window as typeof window & {
                  __PUNCHPRESS_SPLIT_RASTER_PUBLICATION__?: boolean;
                }
              ).__PUNCHPRESS_SPLIT_RASTER_PUBLICATION__
            );
          });
        }
      },
      (frame, previous) => ({
        frame: frame.index,
        coordinate: getDominantSourceCoordinate(frame, start),
        changedRatio: previous
          ? changedPixelRatio(previous, frame, region, {
              step: 4,
              threshold: 96,
            })
          : 0,
      })
    ).finally(() => removeDelayedRasterUploadProbe(page));
    expect(textureProbeInstalled).toBe(true);
    expect(frames.length).toBeGreaterThan(30);
    const abruptChanges = frames.filter(
      ({ changedRatio }) => changedRatio > 0.5
    );
    const sourceJumps = frames.slice(1).flatMap((current, index) => {
      const previous = frames[index];

      const delta = {
        x: current.coordinate.x - previous.coordinate.x,
        y: current.coordinate.y - previous.coordinate.y,
      };

      return Math.abs(delta.x) <= 4 && Math.abs(delta.y) <= 4
        ? []
        : [{ current, delta, previous }];
    });

    expect(abruptChanges, JSON.stringify(frames, null, 2)).toEqual([]);
    expect(sourceJumps, JSON.stringify(frames, null, 2)).toEqual([]);
    expect(splitPublicationObserved).toBe(false);
    await expect(pixelGrid).toBeVisible();
    await expect(samplingSurface).toHaveAttribute(
      "data-raster-sampling",
      "exact"
    );
    expect(await serializeDocument(page)).toBe(beforeDocument);
  }
);

const createCheckerSource = (page: Page) => {
  return page.evaluate((size) => {
    const canvas = document.createElement("canvas");

    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Expected Canvas2D");
    }

    const image = context.createImageData(size, size);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const index = (y * size + x) * 4;
        const expected = [x % 251, y % 251, (x * 17 + y * 31) % 251, 255];

        image.data.set(expected, index);
      }
    }

    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  }, RASTER_SIZE);
};

const installDelayedRasterUploadProbe = (page: Page) => {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      '[data-node-id="space-pan-presentation-raster"] canvas[data-raster-exact-backing="true"]'
    );
    const context = canvas?.getContext("2d");

    if (!context) {
      return false;
    }

    const original = context.drawImage.bind(context);
    const originalClear = context.clearRect.bind(context);
    (
      context as typeof context & {
        __PUNCHPRESS_ORIGINAL_DRAW_IMAGE__?: typeof context.drawImage;
      }
    ).__PUNCHPRESS_ORIGINAL_DRAW_IMAGE__ = context.drawImage;
    (
      context as typeof context & {
        __PUNCHPRESS_ORIGINAL_CLEAR_RECT__?: typeof context.clearRect;
      }
    ).__PUNCHPRESS_ORIGINAL_CLEAR_RECT__ = context.clearRect;
    Object.defineProperty(context, "clearRect", {
      configurable: true,
      value: (...args: Parameters<typeof context.clearRect>) => {
        const testWindow = window as typeof window & {
          __PUNCHPRESS_DELAY_RASTER_UPLOADS__?: number;
          __PUNCHPRESS_RASTER_CLEAR_PENDING__?: boolean;
          __PUNCHPRESS_SPLIT_RASTER_PUBLICATION__?: boolean;
        };

        if ((testWindow.__PUNCHPRESS_DELAY_RASTER_UPLOADS__ ?? 0) > 0) {
          testWindow.__PUNCHPRESS_RASTER_CLEAR_PENDING__ = true;
          testWindow.__PUNCHPRESS_SPLIT_RASTER_PUBLICATION__ = true;
        }

        Reflect.apply(originalClear, context, args);
      },
    });
    Object.defineProperty(context, "drawImage", {
      configurable: true,
      value: (...args: unknown[]) => {
        const testWindow = window as typeof window & {
          __PUNCHPRESS_DELAY_RASTER_UPLOADS__?: number;
          __PUNCHPRESS_RASTER_CLEAR_PENDING__?: boolean;
        };

        if (
          testWindow.__PUNCHPRESS_RASTER_CLEAR_PENDING__ &&
          (testWindow.__PUNCHPRESS_DELAY_RASTER_UPLOADS__ ?? 0) > 0
        ) {
          testWindow.__PUNCHPRESS_DELAY_RASTER_UPLOADS__ =
            (testWindow.__PUNCHPRESS_DELAY_RASTER_UPLOADS__ ?? 0) - 1;
          testWindow.__PUNCHPRESS_RASTER_CLEAR_PENDING__ = false;
          return;
        }

        testWindow.__PUNCHPRESS_RASTER_CLEAR_PENDING__ = false;
        Reflect.apply(original, context, args);
      },
    });

    return true;
  });
};

const removeDelayedRasterUploadProbe = (page: Page) => {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      '[data-node-id="space-pan-presentation-raster"] canvas[data-raster-exact-backing="true"]'
    );
    const context = canvas?.getContext("2d") as
      | (CanvasRenderingContext2D & {
          __PUNCHPRESS_ORIGINAL_CLEAR_RECT__?: CanvasRenderingContext2D["clearRect"];
          __PUNCHPRESS_ORIGINAL_DRAW_IMAGE__?: CanvasRenderingContext2D["drawImage"];
        })
      | null;

    if (context?.__PUNCHPRESS_ORIGINAL_DRAW_IMAGE__) {
      if (context.__PUNCHPRESS_ORIGINAL_CLEAR_RECT__) {
        Object.defineProperty(context, "clearRect", {
          configurable: true,
          value: context.__PUNCHPRESS_ORIGINAL_CLEAR_RECT__,
        });
        context.__PUNCHPRESS_ORIGINAL_CLEAR_RECT__ = undefined;
      }
      Object.defineProperty(context, "drawImage", {
        configurable: true,
        value: context.__PUNCHPRESS_ORIGINAL_DRAW_IMAGE__,
      });
      context.__PUNCHPRESS_ORIGINAL_DRAW_IMAGE__ = undefined;
    }
    (
      window as typeof window & {
        __PUNCHPRESS_DELAY_RASTER_UPLOADS__?: number;
        __PUNCHPRESS_RASTER_CLEAR_PENDING__?: boolean;
        __PUNCHPRESS_SPLIT_RASTER_PUBLICATION__?: boolean;
      }
    ).__PUNCHPRESS_DELAY_RASTER_UPLOADS__ = undefined;
    (
      window as typeof window & {
        __PUNCHPRESS_RASTER_CLEAR_PENDING__?: boolean;
      }
    ).__PUNCHPRESS_RASTER_CLEAR_PENDING__ = undefined;
    (
      window as typeof window & {
        __PUNCHPRESS_SPLIT_RASTER_PUBLICATION__?: boolean;
      }
    ).__PUNCHPRESS_SPLIT_RASTER_PUBLICATION__ = undefined;
  });
};

const createRasterDocument = (src: string) =>
  createPunchFileFromNodes([
    {
      assetId: "asset-space-pan-presentation",
      baseHeight: RASTER_SIZE,
      baseWidth: RASTER_SIZE,
      baseX: 0,
      baseY: 0,
      height: RASTER_SIZE,
      id: RASTER_ID,
      mimeType: "image/png",
      name: "Space Pan Presentation Raster",
      opacity: 1,
      parentId: "root",
      src,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      type: "image",
      visible: true,
      width: RASTER_SIZE,
    },
  ] as never);

const getDominantSourceCoordinate = (
  { image, viewport }: ScreenFrame,
  center: { x: number; y: number }
) => {
  const scaleX = image.width / viewport.width;
  const scaleY = image.height / viewport.height;
  const centerX = Math.round(center.x * scaleX);
  const centerY = Math.round(center.y * scaleY);
  const candidates = new Map<string, number>();

  for (let y = centerY - 8; y <= centerY + 8; y += 1) {
    for (let x = centerX - 8; x <= centerX + 8; x += 1) {
      const index = (y * image.width + x) * 4;
      const red = image.data[index];
      const green = image.data[index + 1];
      const blue = image.data[index + 2];

      if ((red * 17 + green * 31) % 251 !== blue) {
        continue;
      }

      const key = `${red}:${green}`;

      candidates.set(key, (candidates.get(key) ?? 0) + 1);
    }
  }

  const dominant = [...candidates.entries()].sort(
    ([, leftCount], [, rightCount]) => rightCount - leftCount
  )[0];

  if (!dominant) {
    throw new Error("Inconclusive recording. Missing raster source coordinate");
  }

  const [x, y] = dominant[0].split(":").map(Number);

  return { x, y };
};
