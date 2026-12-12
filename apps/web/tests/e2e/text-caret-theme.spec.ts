import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { clickNodeCenter, doubleClickNodeCenter } from "./helpers/canvas";
import {
  getNodeSnapshot,
  gotoEditor,
  loadDocument,
  pauseForUi,
} from "./helpers/editor";

const STROKED_TEXT_NODE = {
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: "#ffffff", kind: "solid" as const },
      },
    ],
    strokes: [
      {
        align: "center" as const,
        cap: "round" as const,
        enabled: true,
        id: "stroke-1",
        join: "round" as const,
        miterLimit: 4,
        opacity: 1,
        paint: { color: "#000000", kind: "solid" as const },
        width: 12,
      },
    ],
  },
  font: {
    family: "Arial",
    fullName: "Arial",
    postscriptName: "ArialMT",
    style: "Regular",
  },
  fontSize: 220,
  id: "stroked-text-node",
  opacity: 1,
  parentId: "root",
  text: "TEST",
  tracking: 10,
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: 420,
    y: 260,
  },
  type: "text" as const,
  visible: true,
  warp: {
    bend: 0.4,
    kind: "arch" as const,
  },
};

const STROKED_TEXT_DOCUMENT = createPunchFileFromNodes([STROKED_TEXT_NODE]);

test(
  "uses a visible caret color in dark mode while editing text",
  { tag: ["@text"] },
  async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("punchpress-theme", "dark");
    });

    await gotoEditor(page);

    await page.getByRole("button", { name: "Text (T)" }).click();
    await pauseForUi(page);

    await page.getByTestId("canvas-stage").click({
      position: { x: 400, y: 300 },
    });
    await pauseForUi(page);

    const textInput = page.getByTestId("canvas-text-input");
    await expect(textInput).toBeVisible();

    const nativeCaretColor = await textInput.evaluate((element) => {
      return window.getComputedStyle(element).caretColor;
    });
    const customCaretStyles = await page
      .getByTestId("canvas-text-caret")
      .evaluate((element) => {
        const styles = window.getComputedStyle(element);

        return {
          backgroundColor: styles.backgroundColor,
          boxShadow: styles.boxShadow,
          mixBlendMode: styles.mixBlendMode,
          screenWidth: element.getBoundingClientRect().width,
        };
      });
    const inputCursor = await textInput.evaluate((element) => {
      return window.getComputedStyle(element).cursor;
    });
    const editingSelectionStyles = await page
      .getByTestId("canvas-text-edit-underline")
      .evaluate((element) => {
        const styles = window.getComputedStyle(element);

        return {
          borderBottomWidth: styles.borderBottomWidth,
          borderTopWidth: styles.borderTopWidth,
          outlineStyle: styles.outlineStyle,
        };
      });
    const inputBlendMode = await textInput.evaluate((element) => {
      return window.getComputedStyle(element).mixBlendMode;
    });

    expect(nativeCaretColor).toBe("rgba(0, 0, 0, 0)");
    expect(customCaretStyles.backgroundColor).toBe("rgb(17, 17, 17)");
    expect(customCaretStyles.boxShadow).not.toBe("none");
    expect(customCaretStyles.mixBlendMode).toBe("normal");
    expect(customCaretStyles.screenWidth).toBeCloseTo(1.5, 1);
    expect(inputCursor).toBe("text");
    // Editing shows a thin underline, not a box around the text.
    expect(editingSelectionStyles).toEqual({
      borderBottomWidth: "1px",
      borderTopWidth: "0px",
      outlineStyle: "none",
    });
    expect(inputBlendMode).toBe("normal");
  }
);

test(
  "uses the same caret blend source in light mode",
  { tag: ["@text"] },
  async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("punchpress-theme", "light");
    });

    await gotoEditor(page);

    await page.getByRole("button", { name: "Text (T)" }).click();
    await pauseForUi(page);

    await page.getByTestId("canvas-stage").click({
      position: { x: 400, y: 300 },
    });
    await pauseForUi(page);

    const textInput = page.getByTestId("canvas-text-input");
    await expect(textInput).toBeVisible();

    const customCaretStyles = await page
      .getByTestId("canvas-text-caret")
      .evaluate((element) => {
        const styles = window.getComputedStyle(element);

        return {
          backgroundColor: styles.backgroundColor,
          boxShadow: styles.boxShadow,
          mixBlendMode: styles.mixBlendMode,
          screenWidth: element.getBoundingClientRect().width,
        };
      });

    expect(customCaretStyles.backgroundColor).toBe("rgb(17, 17, 17)");
    expect(customCaretStyles.boxShadow).not.toBe("none");
    expect(customCaretStyles.mixBlendMode).toBe("normal");
    expect(customCaretStyles.screenWidth).toBeCloseTo(1.5, 1);
  }
);

test(
  "keeps stroked text paint order consistent between normal render and edit preview",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, STROKED_TEXT_DOCUMENT);
    await pauseForUi(page);

    const canvasPath = page.locator(
      '.canvas-node[data-node-id="stroked-text-node"] path'
    );
    await expect(canvasPath.first()).toBeVisible();

    const readPaint = (paths) => {
      return paths.evaluateAll((elements) => {
        return elements.map((element) => [
          element.getAttribute("fill"),
          element.getAttribute("stroke"),
          element.getAttribute("stroke-width"),
          element.getAttribute("paint-order"),
        ]);
      });
    };
    const normalPaint = await readPaint(canvasPath);

    await clickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);
    await doubleClickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);

    const editPreviewPath = page
      .getByTestId("canvas-text-preview")
      .locator("path");
    await expect(editPreviewPath.first()).toBeVisible();
    const editPaint = await readPaint(editPreviewPath);

    // The merged canvas path carries fill under stroke on one element. The edit
    // preview paints per-glyph paths, so it paints every glyph fill before any
    // glyph stroke, with the same paint.
    expect(normalPaint).toEqual([["#ffffff", "#000000", "12", "fill stroke"]]);

    const firstEditStroke = editPaint.findIndex(
      ([, stroke]) => stroke !== "none"
    );
    const lastEditFill = editPaint.findLastIndex(([fill]) => fill !== "none");

    expect(firstEditStroke).toBeGreaterThan(lastEditFill);
    expect(
      new Set(editPaint.map(([fill, stroke]) => `${fill}/${stroke}`))
    ).toEqual(new Set(["#ffffff/none", "none/#000000"]));
  }
);

test(
  "flipped text edits with artwork, input, and caret in one coordinate system",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          ...STROKED_TEXT_NODE,
          transform: {
            ...STROKED_TEXT_NODE.transform,
            rotation: 18,
            scaleX: -1,
          },
        },
      ])
    );
    await pauseForUi(page);
    await clickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);
    await doubleClickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);

    const transforms = await page.evaluate(() => {
      const node = document.querySelector<HTMLElement>(
        '.canvas-node[data-node-id="stroked-text-node"]'
      );
      const caret = document.querySelector<HTMLElement>(
        '[data-testid="canvas-text-caret"]'
      );

      return {
        editor: caret?.parentElement?.style.transform ?? null,
        node: node?.style.transform ?? null,
      };
    });

    expect(transforms.node).toContain("scale(-1");
    expect(transforms.editor).toBe(transforms.node);
  }
);

test(
  "Escape leaves text editing and keeps the typed text",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, STROKED_TEXT_DOCUMENT);
    await pauseForUi(page);
    await clickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);
    await doubleClickNodeCenter(page, "stroked-text-node");
    await pauseForUi(page);

    const textInput = page.getByTestId("canvas-text-input");
    await expect(textInput).toBeVisible();
    await textInput.press("End");
    await textInput.pressSequentially("IE");
    await textInput.press("Escape");
    await pauseForUi(page);

    await expect(textInput).toHaveCount(0);
    const node = await getNodeSnapshot(page, "stroked-text-node");
    expect(node?.text).toBe("TESTIE");
  }
);
