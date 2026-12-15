import { expect, test } from "@playwright/test";

test(
  "Save, update and reopen an editable design with a chosen cover",
  { tag: "@workspace" },
  async ({ page }) => {
    await page.addInitScript(() => {
      let contents: ArrayBuffer;
      const fileName = "Example.design";
      const fileHandle = "/examples/" + fileName;
      Object.defineProperty(window, "electron", {
        value: {
          documentCommands: {
            onCommand: (handler: (action: string) => void) => {
              const save = () => handler("save");
              window.addEventListener("test-save", save);
              return () => window.removeEventListener("test-save", save);
            },
          },
          documentFiles: {
            getRecentDocuments: async () => [],
            chooseSavePath: async ({ formats }: { formats: string[] }) => ({
              filePath: fileHandle,
              fileName,
              format: formats[0],
            }),
            writeSavedFile: async (input: { contents: ArrayBuffer }) => {
              contents = input.contents;
            },
            saveDocument: async (input: { contents: ArrayBuffer }) => {
              contents = input.contents;
              return { canceled: false, fileHandle, fileName };
            },
            openDocument: async () => ({
              contents,
              fileHandle: "/copy/Copy.design",
              fileName: "Copy.design",
            }),
          },
        },
      });
    });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("New File").click();
    await button("Add artboard").click();
    await button("Create").click();
    await expect(page.locator("[data-artboard-body]")).toHaveCount(2);
    const cover = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__!;
      const frame = editor.nodes.all[1].id;
      editor.document.design.setCover(frame);
      return frame;
    });
    const save = async () => {
      await page.evaluate(() => window.dispatchEvent(new Event("test-save")));
      await expect
        .poll(() =>
          page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.document.isDirty)
        )
        .toBe(false);
    };
    await save();
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__!.nodes.addShape({ x: 500, y: 500 })
    );
    await save();
    await button("Open main menu").click();
    await page.getByRole("menuitem", { name: "Home", exact: true }).click();
    await button("Open").click();
    await expect(page.getByText("Copy", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__!;
        return {
          cover: editor.document.design.coverFrameId,
          types: editor.nodes.all.map((node) => node.type).sort(),
          dirty: editor.document.isDirty,
        };
      })
    ).toEqual({
      cover,
      types: ["artboard", "artboard", "shape"],
      dirty: false,
    });
  }
);
