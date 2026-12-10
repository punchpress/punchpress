import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument, setViewport } from "./helpers/editor";
import { decodePng, encodePngDataUrl } from "./helpers/png";
import { MASK_SCENE_NODES } from "./mask-scene";

const RED = [255, 0, 0];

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
  await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.setSelectedNodes([]));
  await setViewport(page, { x: -200, y: -200, zoom: 1 });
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
  const origin = await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const host = editor?.hostRef?.getBoundingClientRect();

    return {
      x: (host?.left ?? 0) - (editor?.viewerRef?.getScrollLeft() ?? 0),
      y: (host?.top ?? 0) - (editor?.viewerRef?.getScrollTop() ?? 0),
    };
  });
  const shot = decodePng(await page.screenshot());

  return points.map(([x, y]) => {
    const offset =
      (Math.round(origin.y + y) * shot.width + Math.round(origin.x + x)) * 4;
    return [...shot.data.subarray(offset, offset + 3)];
  });
};

test("a painted reveal shows the layer only inside, and disabling shows all of it", async ({
  page,
}) => {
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
    editor?.select("photo");
    editor?.addMask("hide");
    editor?.setBrushSettings({ color: "#FFFFFF", size: 30 }, "brush");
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
    window.__PUNCHPRESS_EDITOR__?.setMask({ enabled: false }, "photo")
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
    editor?.setMask({ enabled: true }, "photo");
    editor?.viewMask("photo");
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
});

test("a clip group shows its texture only inside the base", async ({
  page,
}) => {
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
    window.__PUNCHPRESS_EDITOR__?.toggleClipping(["texture"])
  );

  expect(
    await readCanvas(page, [
      [25, 50],
      [75, 50],
      [150, 150],
    ])
  ).toEqual([RED, RED, RED]);
});

test("the canvas matches PNG export for every mask case at 100%", async ({
  page,
}) => {
  await open(
    page,
    MASK_SCENE_NODES.map((node) =>
      node.id === "board" ? { ...node, background: "#ffffff" } : node
    )
  );
  await setViewport(page, { x: -100, y: -100, zoom: 1 });

  const exported = await page.evaluate(async () => {
    const svg =
      await window.__PUNCHPRESS_EDITOR__?.exportSelectedArtboardSvg("board");
    const image = new Image();

    image.src = URL.createObjectURL(
      new Blob([svg ?? ""], { type: "image/svg+xml" })
    );
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = 340;
    canvas.height = 100;
    const context = canvas.getContext("2d");
    context?.drawImage(image, 0, 0);
    return [...(context?.getImageData(0, 0, 340, 100).data ?? [])];
  });
  const points: [number, number][] = [];

  // Inside the artboard's 1 px outline.
  for (let y = 1; y < 99; y += 1) {
    for (let x = 1; x < 339; x += 1) {
      points.push([x, y]);
    }
  }

  const canvas = await readCanvas(page, points);
  const worst = Math.max(
    ...points.map(([x, y], index) =>
      Math.max(
        ...[0, 1, 2].map((channel) =>
          Math.abs(
            exported[(y * 340 + x) * 4 + channel] - canvas[index][channel]
          )
        )
      )
    )
  );

  expect(worst).toBeLessThanOrEqual(2);
});
