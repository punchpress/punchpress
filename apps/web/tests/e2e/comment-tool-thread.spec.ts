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

test(
  "comment tool posts a pinned thread that resolves and hides",
  { tag: ["@comments", "@smoke"] },
  async ({ page }) => {
    await gotoEditor(page);
    await closeLayers(page);
    await loadDocumentFixture(page, "star-node-transform.svg");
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
      const [first] = editor.collaboration.getCommentThreads();
      editor.collaboration.postComment(
        { threadId: first.id },
        "Done, the fill is now #d92d20.",
        "agent:cape"
      );
      editor.collaboration.setThreadWork(first.id, "fixed", "agent:cape");
      editor.collaboration.setThreadWork(
        editor.collaboration.getCommentThreads()[1].id,
        "fixing",
        "agent:cape"
      );
      return { anchor: first.anchor, id: first.id };
    });

    expect(thread.anchor).toMatchObject({
      shapeId: "star-node",
      type: "shape",
    });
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
    await expect(
      popover.getByText("Looks grea", { exact: true })
    ).toBeVisible();
    await expect(pin(page, 1)).toHaveAttribute("data-status", "open");

    await popover.getByRole("button", { name: "Resolve" }).click();
    await expect(popover.getByText("Resolved")).toBeVisible();
    await expect(pin(page, 1)).toBeVisible();

    await popover.getByRole("button", { name: "Close" }).click();
    await expect(pin(page, 1)).toHaveCount(0);
    await expect(page.locator('[data-node-id="star-node"]')).toHaveCount(1);

    await page.getByRole("button", { name: "Show resolved comments" }).click();
    await expect(pin(page, 1)).toHaveAttribute("data-status", "resolved");
  }
);

const postThreadAt = (page: Page, client: { x: number; y: number }) => {
  return page.evaluate(({ x, y }) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const rect = editor.hostRef.getBoundingClientRect();
    const zoom = editor.viewport.zoom;
    const viewer = editor.viewerRef;
    const world = {
      x: (x - rect.left + viewer.getScrollLeft()) / zoom,
      y: (y - rect.top + viewer.getScrollTop()) / zoom,
    };
    return editor.collaboration.postComment(
      { type: "point", ...world },
      "Too dark"
    );
  }, client);
};

test(
  "an open thread closes on Escape or an outside press with any tool",
  { tag: ["@comments"] },
  async ({ page }) => {
    await gotoEditor(page);
    await closeLayers(page);
    await loadDocumentFixture(page, "star-node-transform.svg");
    await waitForNodeReady(page, "star-node");
    await postThreadAt(page, { x: 300, y: 560 });
    await clickNodeCenter(page, "star-node");

    const popover = page.getByRole("dialog", { name: "Comment 1" });
    await pin(page, 1).click();
    await expect(popover).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(popover).toHaveCount(0);
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__.selection.ids)
    ).toEqual(["star-node"]);

    await pin(page, 1).click();
    await expect(popover).toBeVisible();
    await page.mouse.click(700, 200);
    await expect(popover).toHaveCount(0);

    // A short thread has nothing to scroll, so the wheel pans the canvas.
    await pin(page, 1).click();
    const list = popover.locator("[data-comment-scroll]");
    const box = await list.boundingBox();
    const scrollTop = () =>
      page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__.viewerRef.getScrollTop()
      );
    const before = await scrollTop();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 120);
    await expect.poll(scrollTop).toBeGreaterThan(before);

    await popover.getByRole("button", { name: "Resolve" }).click();
    await expect(popover.getByRole("textbox", { name: "Reply" })).toHaveCount(
      0
    );
    await popover.getByRole("button", { name: "Reopen" }).click();
    await expect(popover.getByRole("textbox", { name: "Reply" })).toBeVisible();
  }
);

test(
  "Escape cancels a comment region drag and secondary presses place nothing",
  { tag: ["@comments"] },
  async ({ page }) => {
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
      window.__PUNCHPRESS_EDITOR__.tools.setActive("comment")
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
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__.tools.active)
    ).toBe("comment");
  }
);
