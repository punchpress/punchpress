import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { decodePng } from "./helpers/png";

const artboard = (id: string, x: number, width = 300, height = 200) => ({
  background: "#112233",
  height,
  id,
  locked: false,
  name: id,
  parentId: "root",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 0 },
  type: "artboard",
  visible: true,
  width,
});

const installDirectoryPicker = (page) =>
  page.evaluate(() => {
    const record = { files: [] as { name: string; bytes: number[] }[] };
    const names = new Set<string>();
    window.__DIRECTORY_PICKER__ = record;
    window.showDirectoryPicker = async () => ({
      getFileHandle: async (name: string, options: { create: boolean }) => {
        if (!options?.create) {
          if (names.has(name)) return {};
          throw new DOMException("No file", "NotFoundError");
        }
        if (names.has(name)) {
          throw new Error(
            `Unexpected overwrite or missing create option: ${name}`
          );
        }
        names.add(name);
        const file = { bytes: [] as number[], name };
        record.files.push(file);
        return {
          createWritable: async () =>
            new WritableStream<Uint8Array>({
              write(chunk) {
                file.bytes.push(...chunk);
              },
            }),
        };
      },
    });
  });

const selection = async (page, ids: string[]) =>
  page.evaluate((selected) => {
    window.__PUNCHPRESS_EDITOR__?.selection.set(selected);
  }, ids);

const dialogBox = async (dialog) => {
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  return box;
};

for (const viewport of [
  { height: 900, name: "desktop", width: 1440 },
  { height: 844, name: "mobile", width: 390 },
]) {
  test(
    `Advanced export keeps its dialog size on ${viewport.name}`,
    { tag: ["@workspace"] },
    async ({ page }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await gotoEditor(page);
      await loadDocument(
        page,
        createPunchFileFromNodes([artboard("Poster", 0)] as never)
      );
      await selection(page, ["Poster"]);
      await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");

      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Add size" }).waitFor();
      await dialog.evaluate(async (el) => {
        await Promise.allSettled(el.getAnimations().map((a) => a.finished));
      });
      const before = await dialogBox(dialog);
      const expectFixed = async () => {
        expect(await dialogBox(dialog)).toEqual(before);
        const preview = dialog.getByRole("img", { name: "Export preview" });
        await expect(preview).toBeVisible();
        expect(await preview.evaluate((el) => el.offsetTop)).toBe(0);
      };
      await expectFixed();
      const click = (name: string) =>
        dialog.getByRole("button", { name, exact: true }).click();

      await expect(
        dialog.getByRole("button", { name: "Advanced", exact: true })
      ).toHaveAttribute("aria-expanded", "false");
      await click("JPG");
      await expect(
        dialog.getByRole("slider", { name: /quality/i })
      ).toBeVisible();
      await expectFixed();
      await click("Advanced");
      await expect(
        dialog.getByRole("textbox", { name: "Resolution", exact: true })
      ).toBeVisible();
      await expectFixed();

      await dialog.getByRole("slider", { name: /quality/i }).focus();
      await page.keyboard.press("ArrowRight");
      await expectFixed();

      await click("Add size");
      await expect(
        dialog.getByRole("button", { name: "Export 2 files", exact: true })
      ).toBeVisible();
      await expectFixed();
      await click("Remove size 2");
      await expect(
        dialog.getByRole("button", { name: "Export JPG", exact: true })
      ).toBeVisible();
      await expectFixed();

      await click("SVG");
      await expectFixed();
      await click("PNG");
      await expectFixed();

      await click("Advanced");
      await expectFixed();
      await click("Image size");
      await expectFixed();
    }
  );
}

test(
  "Batch frame export writes each size as a distinct PNG without overwriting",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        artboard("Front", 0, 300, 200),
        artboard("Back", 400, 240, 160),
      ] as never)
    );
    await selection(page, ["Front", "Back"]);
    await installDirectoryPicker(page);
    await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Add size", exact: true }).click();
    await expect(
      dialog.getByRole("button", { name: "Export 4 files", exact: true })
    ).toBeVisible();
    await dialog.getByText("Back-2.png", { exact: true }).click();
    await expect(dialog.getByRole("textbox", { name: "Width 2" })).toHaveValue(
      "120"
    );
    const preview = dialog.getByRole("img", { name: "Export preview" });
    await expect
      .poll(() =>
        preview.evaluate((image: HTMLImageElement) => image.naturalWidth)
      )
      .toBe(120);
    await dialog.getByText("Front-1.png", { exact: true }).click();
    await expect
      .poll(() =>
        preview.evaluate((image: HTMLImageElement) => image.naturalWidth)
      )
      .toBe(300);
    await dialog
      .getByRole("button", { name: "Export 4 files", exact: true })
      .click();

    await expect
      .poll(() => page.evaluate(() => window.__DIRECTORY_PICKER__.files.length))
      .toBe(4);
    const files = await page.evaluate(() => window.__DIRECTORY_PICKER__.files);
    expect(new Set(files.map(({ name }) => name)).size).toBe(4);
    const dimensions = files.map(({ bytes }) => {
      const png = decodePng(Buffer.from(bytes));
      return `${png.width}×${png.height}`;
    });
    expect(dimensions.sort()).toEqual([
      "120×80",
      "150×100",
      "240×160",
      "300×200",
    ]);
  }
);

test(
  "Advanced raster settings reach the saved JPEG and invalid DPI blocks saving",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([artboard("Poster", 0)] as never)
    );
    await page.evaluate(() => {
      window.showSaveFilePicker = async () => ({
        name: "Poster.jpg",
        createWritable: async () => ({
          close: async () => {},
          write: async (blob: Blob) => {
            window.__JPG__ = [...new Uint8Array(await blob.arrayBuffer())];
          },
        }),
      });
    });
    await page.keyboard.press("ControlOrMeta+Alt+Shift+KeyS");
    const dialog = page.getByRole("dialog");
    const click = (name: string) =>
      dialog.getByRole("button", { name, exact: true }).click();
    await click("JPG");
    await dialog.getByRole("slider", { name: /quality/i }).press("ArrowRight");
    await expect(dialog.getByText("86%")).toBeVisible();
    await click("Advanced");
    const dpi = dialog.getByRole("textbox", { name: "Resolution" });
    await dpi.fill("0");
    await expect(
      dialog.getByRole("button", { name: "Export JPG" })
    ).toBeDisabled();
    await dpi.fill("100");
    await expect(dialog.getByText("3 × 2 in")).toBeVisible();
    await dialog.getByRole("combobox", { name: "Color profile" }).click();
    await page.getByRole("option", { name: "Display P3" }).click();
    await dialog.getByRole("combobox", { name: "Resampling" }).click();
    await page.getByRole("option", { name: "Nearest neighbor" }).click();
    await click("Export JPG");
    await expect(dialog).toBeHidden();
    const file = Buffer.from(await page.evaluate(() => window.__JPG__));
    expect(file.includes("ICC_PROFILE")).toBe(true);
    const jfif = file.indexOf("JFIF");
    expect(jfif).toBeGreaterThan(0);
    expect(file.readUInt16BE(jfif + 8)).toBe(100);
    expect(file.readUInt16BE(jfif + 10)).toBe(100);
  }
);
