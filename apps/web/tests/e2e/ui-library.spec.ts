import { expect, test } from "@playwright/test";

test(
  "find an action by keyboard and try it without leaving the preview",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library");
    const search = page.getByRole("searchbox", { name: "Search components" });
    await expect(search).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(search).toBeFocused();
    await search.fill("Export");
    await search.press("Enter");
    await expect(page).toHaveURL("/ui-library#header");
    await page.getByRole("button", { name: "Export", exact: true }).click();
    await expect(page.getByText("Export · Library preview")).toBeVisible();
  }
);

test(
  "retain changes across reference tabs and reset the sample on demand",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#select");
    const blend = page.getByLabel("Blend mode");
    await blend.click();
    await page.getByRole("option", { name: "Multiply" }).click();
    await page.getByRole("button", { name: "Example", exact: true }).click();
    await expect(page.locator("pre")).toContainText("Blend mode");
    await page.getByRole("button", { name: "Source", exact: true }).click();
    await expect(page.locator("pre")).toContainText("@base-ui/react/select");
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(blend).toHaveText("Multiply");
    await page.getByRole("button", { name: "Reset preview" }).click();
    await expect(blend).toHaveText("Normal");
  }
);

test(
  "numeric dialog keeps its actions inside the popup and applies the value",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#numeric-dialog");
    await page.getByRole("button", { name: "Radius · 12 px" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("spinbutton").fill("24");
    const ok = dialog.getByRole("button", { name: "OK" });
    await expect(ok).toBeVisible();
    const popup = await dialog.boundingBox();
    const action = await ok.boundingBox();
    if (!(popup && action)) {
      throw new Error("Missing dialog or action");
    }
    expect(action.y + action.height).toBeLessThanOrEqual(
      popup.y + popup.height
    );
    await ok.click();
    await expect(
      page.getByRole("button", { name: "Radius · 24 px" })
    ).toBeVisible();
  }
);

test(
  "warp picker stays under the pointer as mode-specific fields appear",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#warp");
    const arch = page.getByLabel("Arch", { exact: true }).first();
    await expect(arch).toBeEnabled();
    const position = await arch.boundingBox();
    for (const name of ["Circle", "Wave", "Slant", "Arch"]) {
      const mode = page.getByLabel(name, { exact: true }).first();
      await mode.click();
      await expect(mode).toHaveAttribute("aria-pressed", "true");
      expect(await arch.boundingBox()).toEqual(position);
    }
  }
);

test(
  "icon search narrows a family and the dock changes tools",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#tool-icons");
    await page.getByRole("button", { name: "Layers", exact: true }).click();
    await page.getByLabel("Find an icon").fill("mask");
    await expect(
      page.getByRole("button", { name: "Copy Mask icon" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copy Layers icon" })
    ).toHaveCount(0);
    const brush = page.getByRole("button", { name: "Brush (B)", exact: true });
    await brush.click();
    await expect(brush).toHaveAttribute("aria-pressed", "true");
  }
);

test(
  "sound auditions leave the preference alone and volume survives reload",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#sounds");
    const volume = page.getByLabel("Interface volume");
    await page.getByRole("button", { name: "ratchet", exact: true }).click();
    await expect(volume).toHaveValue("0");
    await page
      .getByRole("button", { name: "Interface sounds", exact: true })
      .click();
    await expect(volume).toHaveValue("35");
    await page.reload();
    await expect(volume).toHaveValue("35");
  }
);

test(
  "toast stack leaves the source controls available",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/ui-library#toast");
    const success = page.getByRole("button", { name: "success", exact: true });
    await success.click();
    await page.getByRole("button", { name: "error", exact: true }).click();
    await expect(
      page.getByText("Changes saved", { exact: true }).first()
    ).toBeVisible();
    await expect(
      page.getByText("Export failed", { exact: true }).first()
    ).toBeVisible();
    await success.click({ trial: true });
  }
);
