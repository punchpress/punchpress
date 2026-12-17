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

test(
  "closing after Undo waits for the pending save and asks about the newer edit",
  { tag: "@workspace" },
  async ({ page }) => {
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    await page.exposeFunction("writeDesign", () => {
      started.resolve();
      return release.promise;
    });
    await page.addInitScript(() => {
      const fileName = "Proof.design";
      const filePath = "/example/" + fileName;
      Object.defineProperty(window, "electron", {
        value: {
          documentFiles: {
            getRecentDocuments: async () => [],
            chooseSavePath: async () => ({
              filePath,
              fileName,
              format: "design",
            }),
            writeSavedFile: async () => undefined,
            saveDocument: async () => {
              await (
                window as Window & { writeDesign: () => Promise<void> }
              ).writeDesign();
              return { canceled: false, fileName, fileHandle: filePath };
            },
          },
        },
      });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "New File", exact: true }).click();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByTestId("canvas-stage")).toBeVisible();
    await page.keyboard.press("ControlOrMeta+s");
    await expect(
      page.locator("[data-slot=tab-trigger][aria-current=page]")
    ).toHaveAccessibleName("Proof");
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__!.nodes.addShape({ x: 500, y: 500 })
    );
    await page.keyboard.press("ControlOrMeta+s");
    await started.promise;
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.locator("[data-slot=tab-dirty-dot]")).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+w");
    release.resolve();
    const prompt = page.getByRole("dialog", {
      name: "Save changes before closing?",
    });
    await expect(prompt).toBeVisible();
    await prompt.getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("[data-slot=tab-dirty-dot]")).toHaveCount(1);
  }
);
