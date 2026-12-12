import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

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
  await page.keyboard.press("ControlOrMeta+e");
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
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.setSelectedNodes([])
    );

    const png = await exportAs(page, "Poster.png");
    expect(png.offered).toEqual(["PNG image", "JPEG image", "SVG"]);
    expect(png.bytes.slice(0, 4)).toEqual([0x89, 0x50, 0x4e, 0x47]);

    const jpg = await exportAs(page, "Poster.jpg");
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
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.setSelectedNodes([])
    );

    const svg = await exportAs(page, "Untitled.svg");
    expect(svg.offered).toEqual(["SVG"]);
    expect(new TextDecoder().decode(new Uint8Array(svg.bytes))).toContain(
      "<svg"
    );
  }
);
