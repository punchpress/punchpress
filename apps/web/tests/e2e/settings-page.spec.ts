import { expect, test } from "@playwright/test";
import type { DesktopExportTargetInput } from "@punchpress/desktop-ipc";

test(
  "settings work from Home and preserve the editor selection and zoom",
  { tag: "@workspace" },
  async ({ page }) => {
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const settings = page.getByRole("dialog", { name: "Settings" });
    const canvasState = () =>
      page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__!;
        return { ids: editor.selection.ids, zoom: editor.viewport.zoom };
      });
    await page.goto("/");
    await expect(button("Scratchpad")).toBeVisible();
    await page.keyboard.press("Meta+,");
    await expect(button("Back to Home")).toBeVisible();
    const canvasAccent = () =>
      page
        .locator(".pp-container")
        .evaluate((element) =>
          getComputedStyle(element).getPropertyValue("--canvas-selected")
        );
    await button("Dark").click();
    const defaultAccent = await canvasAccent();
    await button("Violet").click();
    await page.keyboard.press("Escape");
    await expect(settings).toBeHidden();
    await button("Scratchpad").click();
    await button("Text (T)").waitFor();
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__!.nodes.addArtboard({ x: 0, y: 0 })
    );
    const before = await canvasState();
    expect(before.ids).toHaveLength(1);
    await page.keyboard.press("Control+,");
    await expect(button("Dark")).toHaveAttribute("aria-pressed", "true");
    await expect(button("Violet")).toHaveAttribute("aria-pressed", "true");
    expect(await canvasAccent()).not.toBe(defaultAccent);
    await page.keyboard.press("Delete");
    const search = settings.getByRole("searchbox", { name: "Search settings" });
    await search.fill("resolution");
    await search.press("Enter");
    await button("Add preset").click();
    const size = settings.getByRole("spinbutton", { name: "Longest edge" });
    await size.fill("1200");
    await button("Save").click();
    await expect(button("Edit 1200 px longest edge")).toBeVisible();
    await button("Back to editor").click();
    await expect(settings).toBeHidden();
    expect(await canvasState()).toEqual(before);
    await page.keyboard.press("Meta+,");
    await button("Edit 1200 px longest edge").click();
    await expect(size).toHaveValue("1200");
    await size.fill("1250");
    await button("Save").click();
    await expect(button("Edit 1200 px longest edge")).toHaveCount(0);
    await button("Edit 1250 px longest edge").click();
    await button("Delete").click();
    await page
      .getByRole("dialog", { name: "Delete 1250 px longest edge?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(button("Add preset")).toBeVisible();
    await expect(button("Edit 1250 px longest edge")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(settings).toBeHidden();
  }
);

test(
  "compact settings can save and reopen a desktop destination",
  { tag: "@workspace" },
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 730 });
    await page.addInitScript(() => {
      Object.defineProperty(window, "electron", {
        value: {
          exportTargets: {
            list: async () => [],
            chooseFolder: async () => "/Studio/Designs",
            save: async (input: DesktopExportTargetInput) => [
              { ...input, id: "designs" },
            ],
          },
        },
      });
    });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(button("Scratchpad")).toBeVisible();
    await page.keyboard.press("Meta+,");
    await page.getByRole("combobox", { name: "Settings section" }).click();
    await page.getByRole("option", { name: "Send To" }).click();
    await button("Add destination").click();
    await page.getByPlaceholder("Destination name").fill("Library");
    await button("Command").click();
    await expect(page.getByRole("textbox", { name: "Command" })).toBeVisible();
    await button("Folder").click();
    await expect(button("Choose…")).toBeVisible();
    await button("Export preset").click();
    await expect(page.getByRole("combobox", { name: "Preset" })).toBeVisible();
    await button("Design file").click();
    await expect(page.getByRole("combobox", { name: "Preset" })).toHaveCount(0);
    await button("Choose…").click();
    await button("Save").click();
    await button("Edit Library").click();
    await expect(page.getByPlaceholder("Destination name")).toHaveValue(
      "Library"
    );
    await expect(
      page.getByText("/Studio/Designs", { exact: true })
    ).toBeVisible();
    await page.getByPlaceholder("Destination name").press("Escape");
    await expect(button("Edit Library")).toBeVisible();
    await button("Edit Library").click();
    await page.getByPlaceholder("Destination name").fill("New library");
    await button("Cancel").click();
    await expect(button("Edit Library")).toBeVisible();
  }
);

test(
  "previewing a swatch leaves the selection unchanged and keyboard search navigates settings",
  { tag: "@workspace" },
  async ({ page }) => {
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(button("Scratchpad")).toBeVisible();
    await page.keyboard.press("Meta+,");
    const sample = page.locator(".settings-selection");
    const selectedColor = await sample.evaluate(
      (element) => getComputedStyle(element).color
    );
    await button("Green").hover();
    await expect(sample).not.toHaveCSS("color", selectedColor);
    await expect(button("Blue")).toHaveAttribute("aria-pressed", "true");
    await button("Appearance").click();
    await expect(sample).toHaveCSS("color", selectedColor);
    const search = page.getByRole("searchbox", { name: "Search settings" });
    await page.keyboard.press("/");
    await expect(search).toBeFocused();
    await search.fill("workspace");
    await search.press("ArrowDown");
    await expect(button("Appearance")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const tools = page.getByRole("searchbox", { name: "Find a tool" });
    await tools.fill("shift+w");
    await expect(
      page.getByText("Magic Wand", { exact: false }).first()
    ).toBeVisible();
    await tools.press("Escape");
    await expect(tools).toHaveValue("");
    await button("Shortcuts").click();
    await page.keyboard.press("Control+f");
    await expect(tools).toBeFocused();
    await button("Shortcuts").click();
    await page.keyboard.press("/");
    await expect(search).toBeFocused();
    await search.fill("audio");
    await search.press("Escape");
    await expect(search).toHaveValue("");
    await search.fill("resolution");
    await search.press("Enter");
    await expect(button("Add preset")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(search).toBeHidden();
  }
);

test(
  "desktop destination edits survive a cancelled navigation and focus returns to the saved row",
  { tag: "@workspace" },
  async ({ page }) => {
    await page.addInitScript(() => {
      const targets: DesktopExportTargetInput[] = [
        {
          id: "original",
          name: "Print",
          folder: "/Print",
          command: "",
          output: "print",
          includePng: false,
          includeSvg: false,
        },
      ];
      Object.defineProperty(window, "electron", {
        value: {
          exportTargets: {
            list: async () => targets,
            chooseFolder: async () => "/Studio/Proofs",
            save: async (input: DesktopExportTargetInput) => [
              ...targets,
              { ...input, id: "proof" },
            ],
          },
        },
      });
    });
    await page.goto("/");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await expect(button("Scratchpad")).toBeVisible();
    await page.keyboard.press("Meta+,");
    await button("Send To").click();
    const name = page.getByPlaceholder("Destination name");
    await expect(name).toHaveCount(0);
    await button("Edit Print").click();
    await name.fill("Custom");
    await button("Appearance").click();
    const prompt = page.getByRole("dialog", {
      name: "Discard destination changes?",
    });
    await prompt.getByRole("button", { name: "Cancel" }).click();
    await expect(name).toHaveValue("Custom");
    await button("Back to Send To").click();
    await prompt.getByRole("button", { name: "Discard" }).click();
    await button("Add destination").click();
    await expect(
      page.getByRole("heading", { name: "New destination" })
    ).toBeVisible();
    await name.fill("Proofs");
    await button("Choose…").click();
    await button("Save").click();
    await expect(button("Edit Proofs")).toBeFocused();
    await expect(name).toHaveCount(0);
    await button("Edit Proofs").click();
    await expect(name).toHaveValue("Proofs");
    await button("Delete").click();
    await page
      .getByRole("dialog", { name: "Delete Proofs?" })
      .getByRole("button", { name: "Cancel" })
      .click();
    await expect(name).toHaveValue("Proofs");
    await name.fill("Proofs draft");
    await name.press("Escape");
    await prompt.getByRole("button", { name: "Cancel" }).click();
    await expect(name).toHaveValue("Proofs draft");
    await button("Back to Send To").click();
    await prompt.getByRole("button", { name: "Discard" }).click();
    await expect(button("Edit Proofs")).toBeFocused();
    await button("Edit Print").click();
    await expect(name).toHaveValue("Print");
    await expect(button("Edit Proofs")).toHaveCount(0);
    await name.press("Escape");
    await expect(button("Edit Print")).toBeFocused();
    await expect(name).toHaveCount(0);
  }
);

test(
  "agent setup uses the same pane and Back and Escape return to the agent",
  { tag: "@workspace" },
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "electron", {
        value: {
          agents: {
            getStatus: async () => ({
              agents: [
                {
                  id: "codex",
                  name: "Codex",
                  installed: true,
                  configPath: "~/.codex/config.toml",
                  config: { kind: "added", current: true },
                  connectedClients: ["Codex"],
                },
              ],
              otherClients: [],
              url: "http://127.0.0.1:4901/mcp",
            }),
            onChange: () => () => undefined,
          },
        },
      });
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await page.goto("/");
    await expect(button("Scratchpad")).toBeVisible();
    await page.keyboard.press("Meta+,");
    await button("Agents").click();
    await expect(page.getByText("MCP configuration")).toHaveCount(0);
    await button("Manage Codex").press("Enter");
    await expect(page.getByText("MCP configuration")).toBeVisible();
    await expect(page.getByText("Try a prompt")).toHaveCount(0);
    await expect(button("Copy server address")).toBeVisible();
    await expect(button("Set up Other agents")).toHaveCount(0);
    await button("Back to Agents").click();
    await expect(button("Manage Codex")).toBeFocused();
    await button("Set up Other agents").click();
    await expect(page.getByText("MCP configuration")).toHaveCount(0);
    await expect(button("Copy config snippet")).toBeVisible();
    await button("Copy config snippet").press("Escape");
    await expect(button("Set up Other agents")).toBeFocused();
    await expect(button("Copy config snippet")).toHaveCount(0);
  }
);
