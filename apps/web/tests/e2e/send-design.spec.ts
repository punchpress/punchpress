import { writeFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import type { DesktopExportTargetRunPayload } from "@punchpress/desktop-ipc";

test(
  "Send To delivers a shared editable design for selected frames",
  { tag: "@workspace" },
  async ({ page }, info) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "electron", {
        value: {
          exportTargets: {
            list: async () => [
              {
                id: "library",
                name: "Library",
                command: "local-tool",
                output: "design",
                includeSvg: false,
                includePng: false,
              },
            ],
            run: (payload: DesktopExportTargetRunPayload) => {
              const bytes = payload.files[0]?.bytes;
              if (bytes) {
                document.body.dataset.delivery = JSON.stringify({
                  frames: payload.frameCount,
                  names: payload.files.map((file) => file.relativePath),
                  bytes: Array.from(new Uint8Array(bytes)),
                });
              }
              return Promise.resolve({
                ok: true,
                message: "Sent to Library",
                exitCode: 0,
              });
            },
          },
        },
      });
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
    await page.getByRole("button", { name: "Text (T)", exact: true }).waitFor();
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__!;
      const ids: string[] = [];
      for (let index = 0; index < 21; index++) {
        editor.nodes.addArtboard({ x: index * 6000, y: 0 });
        const id = editor.selection.id!;
        editor.nodes.update(id, {
          width: 80,
          height: 100,
          name: "Birthday " + index,
          background: "#ab65" + String(index).padStart(2, "0"),
        });
        ids.push(id);
      }
      editor.document.design.setCover(ids[20]);
      editor.selection.set(ids.slice(0, 20));
      editor.viewport.fitDocument();
    });
    await page
      .getByText("Birthday 19", { exact: true })
      .last()
      .click({ button: "right", position: { x: 5, y: 6 } });
    await page.getByRole("menuitem", { name: "Send To", exact: true }).hover();
    await page.getByRole("menuitem", { name: /Library/ }).click();
    await expect(page.getByText("Sent to Library")).toBeVisible();
    const delivery = await page.evaluate(() =>
      JSON.parse(document.body.dataset.delivery!)
    );
    expect(delivery.frames).toBe(20);
    expect(delivery.names).toHaveLength(1);
    expect(delivery.names[0]).toMatch(/\.design$/);
    await writeFile(
      info.outputPath("Birthday.design"),
      Buffer.from(delivery.bytes)
    );
    const count = await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__!;
      const { bytes } = JSON.parse(document.body.dataset.delivery!);
      await editor.document.design.load(new Uint8Array(bytes));
      return editor.nodes.all.filter((node) => node.type === "artboard").length;
    });
    expect(count).toBe(21);
  }
);
