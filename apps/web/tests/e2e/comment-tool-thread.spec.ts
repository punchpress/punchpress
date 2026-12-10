import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { clickNodeCenter } from "./helpers/canvas";
import {
  closeLayers,
  gotoEditor,
  loadDocumentFixture,
  waitForNodeReady,
} from "./helpers/editor";

// Set to save light and dark screenshots of the comment UI for review.
const SCREENSHOT_DIR = process.env.PUNCHPRESS_COMMENT_SCREENSHOT_DIR;

const capture = async (page: Page, name: string) => {
  if (!SCREENSHOT_DIR) {
    return;
  }

  mkdirSync(SCREENSHOT_DIR, { recursive: true });

  for (const theme of ["light", "dark"]) {
    await page.evaluate((isDark) => {
      document.documentElement.classList.toggle("dark", isDark);
    }, theme === "dark");
    await page.screenshot({
      path: join(SCREENSHOT_DIR, `${name}-${theme}.png`),
    });
  }

  await page.evaluate(() => document.documentElement.classList.remove("dark"));
};

const pin = (page: Page, number: number) =>
  page.locator(`[data-comment-pin="${number}"]`);

test("comment tool posts a pinned thread that resolves and hides", async ({
  page,
}) => {
  await gotoEditor(page);
  await closeLayers(page);
  await loadDocumentFixture(page, "star-node-transform.punch");
  await waitForNodeReady(page, "star-node");

  await page.getByRole("button", { name: "Comment (C)" }).click();
  await clickNodeCenter(page, "star-node");

  const composer = page.getByRole("dialog", { name: "New comment" });
  await composer.getByRole("textbox").fill("Make the star red");
  await capture(page, "pending-composer");
  await composer.getByRole("textbox").press("Enter");

  await expect(composer).toHaveCount(0);
  await expect(pin(page, 1)).toHaveText("1");
  await expect(pin(page, 1)).toHaveAttribute("data-status", "open");

  await page.mouse.click(300, 560);
  await page
    .getByRole("dialog", { name: "New comment" })
    .getByRole("textbox")
    .fill("Tighten the spacing here");
  await page.keyboard.press("Enter");
  await expect(pin(page, 2)).toHaveText("2");

  const thread = await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const [first] = editor.getCommentThreads();
    editor.postComment(
      { threadId: first.id },
      "Done, the fill is now #d92d20.",
      "agent:cape"
    );
    editor.setThreadWork(first.id, "fixed", "agent:cape");
    editor.setThreadWork(
      editor.getCommentThreads()[1].id,
      "fixing",
      "agent:cape"
    );
    return { anchor: first.anchor, id: first.id };
  });

  expect(thread.anchor).toMatchObject({ shapeId: "star-node", type: "shape" });
  await expect(pin(page, 1)).toHaveAttribute("data-status", "fixed");
  await expect(pin(page, 2)).toHaveAttribute("data-status", "fixing");
  await capture(page, "pins-on-canvas");

  await pin(page, 1).click();
  const popover = page.getByRole("dialog", { name: "Comment 1" });
  await expect(popover.getByText("Fixed, review")).toBeVisible();
  await expect(popover.getByText("Agent")).toBeVisible();
  await capture(page, "thread-popover-agent-fixed");

  const reply = popover.getByRole("textbox", { name: "Reply" });
  await reply.fill("Looks great");
  // Backspace inside the popover edits the reply, never the canvas.
  await reply.press("Backspace");
  await reply.press("Enter");
  await expect(popover.getByText("Looks grea", { exact: true })).toBeVisible();
  await expect(pin(page, 1)).toHaveAttribute("data-status", "open");

  await popover.getByRole("button", { name: "Resolve" }).click();
  await expect(popover.getByText("Resolved")).toBeVisible();
  await expect(pin(page, 1)).toBeVisible();

  await popover.getByRole("button", { name: "Close" }).click();
  await expect(pin(page, 1)).toHaveCount(0);
  await expect(page.locator('[data-node-id="star-node"]')).toHaveCount(1);

  await page.getByRole("button", { name: "Show resolved comments" }).click();
  await expect(pin(page, 1)).toHaveAttribute("data-status", "resolved");
});

test("Escape cancels a comment region drag and secondary presses place nothing", async ({
  page,
}) => {
  await gotoEditor(page);
  await closeLayers(page);
  await page.getByRole("button", { name: "Comment (C)" }).click();

  await page.mouse.click(400, 400, { button: "right" });
  await page.mouse.click(400, 400, { button: "middle" });
  await expect(page.getByRole("dialog", { name: "New comment" })).toHaveCount(
    0
  );
  await page.keyboard.press("Escape");
  await page.evaluate(() =>
    window.__PUNCHPRESS_EDITOR__.setActiveTool("comment")
  );

  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.move(400, 380, { steps: 4 });
  await expect(page.locator("[data-comment-region]")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(page.locator("[data-comment-region]")).toHaveCount(0);

  await page.mouse.move(450, 420, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator("[data-comment-region]")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "New comment" })).toHaveCount(
    0
  );
  expect(
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__.activeTool)
  ).toBe("comment");
});
