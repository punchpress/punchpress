import { expect, test } from "@playwright/test";
import {
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { decodePng } from "./helpers/png";

const artboard = (id: string, x: number) => ({
  background: null,
  height: 200,
  id,
  locked: false,
  name: id,
  parentId: "root",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 0 },
  type: "artboard",
  visible: true,
  width: 300,
});

// Stands in for the browser's save picker: records the formats offered and
// answers with `fileName`, capturing what gets written.
const stubSavePicker = (page, fileName: string) => {
  return page.evaluate((name) => {
    const record = { bytes: [] as number[], offered: [] as string[] };
    window.__SAVE_PICKER__ = record;
    window.showSaveFilePicker = (options) => {
      record.offered = options.types.map((type) => type.description);
      return Promise.resolve({
        createWritable: async () => ({
          close: () => Promise.resolve(),
          write: async (blob: Blob) => {
            record.bytes = [...new Uint8Array(await blob.arrayBuffer())];
          },
        }),
        name,
      });
    };
  }, fileName);
};

const exportAs = async (page, fileName: string) => {
  await stubSavePicker(page, fileName);
  await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
  if (!fileName.endsWith(".svg")) {
    const dialog = page.getByRole("dialog");
    const format = fileName.endsWith(".jpg") ? "JPG" : "PNG";
    await dialog.getByRole("button", { name: format, exact: true }).click();
    await dialog.getByRole("button", { name: "Export " + format }).click();
  }
  await expect
    .poll(() => page.evaluate(() => window.__SAVE_PICKER__.bytes.length))
    .toBeGreaterThan(0);
  return page.evaluate(() => window.__SAVE_PICKER__);
};

test(
  "Export writes the document's artboard as PNG or JPG",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([artboard("Poster", 0)] as never)
    );
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));

    const png = await exportAs(page, "Poster.png");
    expect(png.offered).toEqual(["PNG image"]);
    expect(png.bytes.slice(0, 4)).toEqual([0x89, 0x50, 0x4e, 0x47]);

    const jpg = await exportAs(page, "Poster.jpg");
    expect(jpg.offered).toEqual(["JPEG image"]);
    expect(jpg.bytes.slice(0, 3)).toEqual([0xff, 0xd8, 0xff]);
  }
);

test(
  "Export offers only SVG with several artboards and none selected",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        artboard("Front", 0),
        artboard("Back", 400),
      ] as never)
    );
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));

    const svg = await exportAs(page, "Untitled.svg");
    expect(svg.offered).toEqual(["PunchPress SVG"]);
    expect(new TextDecoder().decode(new Uint8Array(svg.bytes))).toContain(
      "<svg"
    );
  }
);

test(
  "Frame export remembers custom sizes and writes a scaled PNG without the frame fill",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          ...artboard("Poster", 0),
          background: "#112233",
          width: 4500,
          height: 3600,
        },
      ] as never)
    );
    await stubSavePicker(page, "Poster.png");
    const dialog = page.getByRole("dialog");
    await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
    const presets = page.getByRole("button", { name: "Presets", exact: true });
    const menu = page.getByRole("dialog", { name: "Size presets" });
    const option = (name: string) =>
      menu.getByRole("button", { name, exact: true });
    await dialog
      .getByRole("textbox", { name: "Width", exact: true })
      .fill("1250");
    await expect(
      dialog.getByRole("textbox", { name: "Height", exact: true })
    ).toHaveValue("1000");
    await presets.click();
    await option("Save 1250 px longest edge").click();
    await option("1250 px longest edge").click();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
    await presets.click();
    await option("1250 px longest edge").click();
    await expect(dialog.getByText("1250 × 1000 px")).toBeVisible();
    await presets.click();
    await option("Remove 1250 px longest edge").click();
    await expect(option("1250 px longest edge")).toHaveCount(0);
    await option("1000 px longest edge").click();
    await dialog
      .getByRole("checkbox", { name: "Transparent background" })
      .check();
    await dialog.getByRole("button", { name: "Export PNG" }).click();
    await expect
      .poll(() => page.evaluate(() => window.__SAVE_PICKER__.bytes.length))
      .toBeGreaterThan(0);
    const png = decodePng(
      Buffer.from(await page.evaluate(() => window.__SAVE_PICKER__.bytes))
    );
    expect([png.width, png.height]).toEqual([1000, 800]);
    expect(png.data[3]).toBe(0);
  }
);

test(
  "Export selection combines loose layers in paint order and omits an overlapping bystander",
  { tag: ["@workspace"] },
  async ({ page }) => {
    const layer = (id: string, x: number, color: string) => {
      const node = createDefaultShapeNode("ellipse");
      return {
        ...node,
        id,
        parentId: "root",
        width: 100,
        height: 80,
        transform: { ...node.transform, x, y: -80 },
        appearance: createSolidAppearance({ fill: color }),
      };
    };
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        layer("Photo", -100, "#ff0000"),
        layer("Print", -40, "#0000ff"),
        layer("Unselected", -40, "#00ff00"),
      ])
    );
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.set(["Print", "Photo"])
    );
    const saved = await exportAs(page, "Selection.png");
    const png = decodePng(Buffer.from(saved.bytes));
    expect([png.width, png.height]).toEqual([160, 80]);
    const pixel = (x: number) => {
      const i = (40 * png.width + x) * 4;
      return [...png.data.subarray(i, i + 4)];
    };
    expect(pixel(20)).toEqual([255, 0, 0, 255]);
    expect(pixel(80)).toEqual([0, 0, 255, 255]);
    expect(pixel(115)).toEqual([0, 0, 255, 255]);
  }
);

test(
  "Size controls work without presets, including independent scales and linking from height",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        { ...artboard("Poster", 0), background: "#cc0000" },
      ] as never)
    );
    await stubSavePicker(page, "Poster.png");
    await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
    const dialog = page.getByRole("dialog");
    const width = dialog.getByRole("textbox", { name: "Width", exact: true });
    const height = dialog.getByRole("textbox", { name: "Height", exact: true });
    const click = (name: string) =>
      dialog.getByRole("button", { name, exact: true }).click();
    await height.fill("100");
    await expect(width).toHaveValue("150");
    await click("Percent");
    await expect(width).toHaveValue("50");
    await click("Unlock aspect ratio");
    await height.fill("75");
    await expect(width).toHaveValue("50");
    await expect(dialog.getByText("150 × 150 px")).toBeVisible();
    await click("Lock aspect ratio");
    await expect(width).toHaveValue("75");
    await click("Pixels");
    await expect(width).toHaveValue("225");
    await expect(height).toHaveValue("150");
    await click("Unlock aspect ratio");
    await width.fill("0");
    await expect(
      dialog.getByRole("button", { name: "Export PNG" })
    ).toBeDisabled();
    await width.fill("150");
    const image = dialog.getByRole("img");
    const box = await image.boundingBox();
    expect(box?.width).toBe(box?.height);
    const preview = decodePng(await image.screenshot());
    const top = (preview.width * 5 + Math.floor(preview.width / 2)) * 4;
    expect([...preview.data.subarray(top, top + 4)]).toEqual([204, 0, 0, 255]);
    await click("Export PNG");
    await expect
      .poll(() => page.evaluate(() => window.__SAVE_PICKER__.bytes.length))
      .toBeGreaterThan(0);
    const png = decodePng(
      Buffer.from(await page.evaluate(() => window.__SAVE_PICKER__.bytes))
    );
    expect([png.width, png.height]).toEqual([150, 150]);
    expect([...png.data.subarray(0, 4)]).toEqual([204, 0, 0, 255]);
    expect([...png.data.subarray(-4)]).toEqual([204, 0, 0, 255]);
  }
);
