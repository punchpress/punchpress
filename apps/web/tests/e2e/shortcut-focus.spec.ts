import { expect, type Page, test } from "@playwright/test";
import type { DesktopEditorCommand } from "@punchpress/desktop-ipc";
import { gotoEditor, loadDocumentFixture } from "./helpers/editor";
import { openLayerSettings } from "./helpers/layer-settings";

const send = (page: Page, command: DesktopEditorCommand) =>
  page.evaluate((detail) => {
    window.dispatchEvent(new CustomEvent("editor-command", { detail }));
  }, command);

test.describe("Desktop shortcuts", { tag: "@workspace" }, () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.assign(window, {
        electron: {
          editorCommands: {
            onCommand(callback: (command: DesktopEditorCommand) => void) {
              const listener = (event: CustomEvent) => callback(event.detail);
              window.addEventListener("editor-command", listener);
              return () =>
                window.removeEventListener("editor-command", listener);
            },
          },
        },
      });
    });
  });

  test("native actions follow the editor and leave the shortcuts dialog alone", async ({
    page,
  }) => {
    await gotoEditor(page);
    await send(page, { type: "action", action: "artboard" });
    await expect(page.locator(".navigator-map")).toBeVisible();
    await send(page, { type: "panel", action: "navigator" });
    await expect(page.locator(".navigator-map")).toHaveCount(0);
    await send(page, { type: "action", action: "actual" });
    const zoom = () =>
      page.evaluate(() => window.__PUNCHPRESS_EDITOR__.viewport.zoom);
    await expect.poll(zoom).toBeCloseTo(1);
    await send(page, { type: "workspace", action: "shortcuts" });
    await expect(
      page.getByRole("heading", { name: "Shortcuts" })
    ).toBeVisible();
    await send(page, { type: "action", action: "in" });
    expect(await zoom()).toBeCloseTo(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await send(page, { type: "action", action: "in" });
    await expect.poll(zoom).toBeGreaterThan(1);
  });

  test("Fill settings accept history commands and keep unrelated commands off the canvas", async ({
    page,
  }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "shape-node-transform.svg");
    await page.locator('[data-node-id="shape-node"]').click();
    const fill = await openLayerSettings(page, "Fill");
    const kind = fill.getByRole("combobox", { name: "Paint kind" });
    await kind.click();
    await page.getByRole("option", { name: "Linear" }).click();
    const stops = fill.getByTestId("appearance-gradient-stop");
    await expect(stops).toHaveCount(2);
    await kind.focus();
    const snapping = () =>
      page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__.selection.snappingEnabled
      );
    const before = await snapping();
    await send(page, { type: "view", action: "toggle-snapping" });
    expect(await snapping()).toBe(before);
    await send(page, { type: "history", action: "undo" });
    await expect(stops).toHaveCount(0);
    await expect(fill).toBeVisible();
    await send(page, { type: "history", action: "redo" });
    await expect(stops).toHaveCount(2);
    await page.keyboard.press("Escape");
    await expect(fill).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Fill settings" })
    ).toBeVisible();
  });

  test("Home search owns select all, undo and redo", async ({ page }) => {
    await page.goto("/");
    const field = page.getByLabel("Search designs");
    await field.focus();
    await page.keyboard.insertText("poster");
    await send(page, { type: "edit", action: "select-all" });
    await expect(
      field.evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ])
    ).resolves.toEqual([0, 6]);
    await send(page, { type: "history", action: "undo" });
    await expect(field).toHaveValue("");
    await send(page, { type: "history", action: "redo" });
    await expect(field).toHaveValue("poster");
  });

  test("canvas and Properties text keep editing commands off the artwork", async ({
    page,
  }) => {
    await gotoEditor(page);
    await page.getByRole("button", { name: "Text (T)" }).click();
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    const canvas = page.getByTestId("canvas-text-input");
    await canvas.fill("YOUR TEXT");
    const snapshot = () =>
      page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__;
        return {
          nodes: editor.nodes.all,
          snap: editor.selection.snappingEnabled,
        };
      });
    const checkTextField = async (field: typeof canvas) => {
      await field.click();
      await send(page, { type: "edit", action: "select-all" });
      await expect(
        field.evaluate((el: HTMLInputElement) => [
          el.selectionStart,
          el.selectionEnd,
        ])
      ).resolves.toEqual([0, 9]);
      const before = await snapshot();
      await send(page, { type: "workspace", action: "commands" });
      await expect(
        page.getByPlaceholder("Type a command or search...")
      ).toHaveCount(0);
      await send(page, { type: "selection", action: "flip-horizontal" });
      await send(page, { type: "selection", action: "flip-vertical" });
      await send(page, { type: "view", action: "toggle-snapping" });
      expect(await snapshot()).toEqual(before);
      await page.keyboard.insertText("HV");
      await send(page, { type: "history", action: "undo" });
      await expect(field).toHaveValue("YOUR TEXT");
      await send(page, { type: "history", action: "redo" });
      await expect(field).toHaveValue("HV");
      await send(page, { type: "history", action: "undo" });
    };
    await checkTextField(canvas);
    await send(page, { type: "edit", action: "select-all" });
    await expect(page.getByTestId("canvas-text-selection")).toBeVisible();
    await checkTextField(page.getByLabel("Text", { exact: true }));
    await page.keyboard.press("Control+k");
    await expect(
      page.getByPlaceholder("Type a command or search...")
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 200, y: 200 } });
    const before = await snapshot();
    await send(page, { type: "view", action: "toggle-snapping" });
    expect((await snapshot()).snap).toBe(!before.snap);
  });
});

test(
  "New Layer and New File have distinct shortcuts",
  { tag: ["@workspace", "@smoke"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    await page.keyboard.press("Control+Shift+n");
    await expect(page.getByText("No layers yet.")).toHaveCount(0);
    await expect(page.getByLabel("File name")).toHaveCount(0);
    await page.keyboard.press("Control+n");
    await expect(page.getByLabel("File name")).toBeVisible();
  }
);

test(
  "Space activates a dialog button and the command menu stays out of the dialog",
  { tag: "@workspace" },
  async ({ page }) => {
    await gotoEditor(page);
    await page.getByRole("button", { name: "New file", exact: true }).click();
    const cancel = page.getByRole("button", { name: "Cancel", exact: true });
    await cancel.focus();
    await page.keyboard.press("Control+k");
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    await page.keyboard.press("Control+k");
    const command = page.getByPlaceholder("Type a command or search...");
    await expect(command).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(command).toHaveCount(0);
  }
);
