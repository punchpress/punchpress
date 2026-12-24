import { expect, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

test(
  "a raster can be traced, inspected, canceled and applied as a single history step",
  { tag: ["@raster"] },
  async ({ page }) => {
    test.skip(
      !process.env.PUNCHPRESS_VECTORIZER_PATH,
      "Requires the private tracing worker."
    );
    await gotoEditor(page);
    await page.locator(".canvas-host").evaluate(async (host) => {
      const canvas = document.createElement("canvas");
      canvas.width = 240;
      canvas.height = 180;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffedc5";
      ctx.fillRect(0, 0, 240, 180);
      ctx.fillStyle = "#cd422b";
      ctx.beginPath();
      ctx.arc(110, 80, 56, 0, 2 * Math.PI);
      ctx.fill();
      const dataTransfer = new DataTransfer();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve)
      );
      dataTransfer.items.add(
        new File([blob!], "Print.png", { type: "image/png" })
      );
      const box = host.getBoundingClientRect();
      for (const type of ["dragover", "drop"]) {
        host.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: box.x + box.width / 2,
            clientY: box.y + box.height / 2,
            dataTransfer,
          })
        );
      }
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const layers = () =>
      page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.nodes.all.map((node) => [
          node.type,
          node.visible,
        ])
      );
    await button("Vectorize").click();
    await button("Cancel").click();
    expect(await layers()).toEqual([["image", true]]);
    await button("Vectorize").click();
    const dialog = page.getByRole("dialog", { name: "Vectorize image" });
    const finish = dialog.getByRole("combobox", { name: "Finish" });
    await expect(finish).toHaveText("Print");
    await finish.click();
    await page.getByRole("option", { name: /Halftone/ }).click();
    const angle = dialog.getByRole("slider", { name: "Dot angle" });
    const spacing = dialog.getByRole("slider", { name: "Dot spacing" });
    await expect(angle).toHaveAttribute("aria-valuenow", "45");
    await expect(spacing).toHaveAttribute("aria-valuetext", "Auto");
    await spacing.press("ArrowRight");
    await expect(spacing).toHaveAttribute("aria-valuetext", "2 px");
    await finish.click();
    await page.getByRole("option", { name: /Preserve/ }).click();
    await expect(spacing).toBeHidden();
    await expect(angle).toBeHidden();
    await expect(button("Apply")).toBeEnabled();
    await dialog.getByText("Split", { exact: true }).click();
    await dialog.getByLabel("Zoom in").click();
    await expect(dialog.getByLabel("Fit preview")).toHaveText("2×");
    await expect(
      dialog.getByLabel("Compare original and vector")
    ).toBeVisible();
    await button("Apply").click();
    await expect(dialog).toBeHidden();
    const traced = await layers();
    expect(traced?.slice(0, 2)).toEqual([
      ["image", false],
      ["group", true],
    ]);
    expect(traced?.length).toBeGreaterThan(2);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(layers).toEqual([["image", true]]);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(layers).toEqual(traced);
  }
);
