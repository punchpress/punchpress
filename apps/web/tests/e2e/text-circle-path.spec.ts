import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getHandleIconRotationDeg,
  getStateSnapshot,
  gotoEditor,
  pauseForUi,
  resizeSelectionFromCorner,
  rotateSelectionFromCorner,
  rotateSelectionFromCornerWithoutRelease,
  selectNodeTool,
  waitForNodeReady,
} from "./helpers/editor";

const TEST_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
};

const CIRCLE_DOCUMENT = createPunchFileFromNodes([
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
        },
      ],
      strokes: [],
    },
    font: TEST_FONT,
    fontSize: 120,
    id: "circle-node",
    opacity: 1,
    parentId: "root",
    text: "HEY",
    tracking: 0,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 380,
      y: 220,
    },
    type: "text",
    visible: true,
    warp: {
      inverted: false,
      kind: "circle",
      pathPosition: 0,
      radius: 320,
      sweepDeg: 140,
    },
  },
]);

const PLAIN_TEXT_DOCUMENT = createPunchFileFromNodes([
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
        },
      ],
      strokes: [],
    },
    font: TEST_FONT,
    fontSize: 120,
    id: "plain-text-node",
    opacity: 1,
    parentId: "root",
    text: "HEY",
    tracking: 0,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 380,
      y: 220,
    },
    type: "text",
    visible: true,
    warp: {
      kind: "none",
    },
  },
]);

const loadCircleDocument = async (page) => {
  await page.evaluate((contents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    if (!editor) {
      return false;
    }

    editor.document.load(contents);
    return true;
  }, CIRCLE_DOCUMENT);

  await page.waitForFunction(() => {
    return !window.__PUNCHPRESS_EDITOR__?.pendingViewportFocusFrame;
  });
};

const loadPlainTextDocument = async (page) => {
  await page.evaluate((contents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    if (!editor) {
      return false;
    }

    editor.document.load(contents);
    return true;
  }, PLAIN_TEXT_DOCUMENT);
};

const setViewportZoom = async (page, zoom) => {
  await page.evaluate((nextZoom) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const viewer = editor?.viewerRef;

    if (!(editor && viewer)) {
      return false;
    }

    viewer.setTo?.({
      x: viewer.getScrollLeft?.() || 0,
      y: viewer.getScrollTop?.() || 0,
      zoom: nextZoom,
    });
    editor.viewport.setZoom(nextZoom);
    editor.onViewportChange?.();

    return true;
  }, zoom);
};

const createCircleTextNodeFromUi = async (page) => {
  await page.getByRole("button", { name: "Text (T)" }).click();
  await pauseForUi(page);

  await page.mouse.click(400, 300);
  await pauseForUi(page);

  const textInput = page.getByTestId("canvas-text-input");
  await textInput.fill("YOUR TEXT");
  await pauseForUi(page);
  await textInput.press("Enter");
  await pauseForUi(page);

  await page.getByRole("button", { name: "Circle" }).click();
  await pauseForUi(page);

  await page.keyboard.press("Escape");
  await pauseForUi(page);

  await expect(page.locator(".canvas-node[data-node-id]")).toHaveCount(1);
};

const getRectCenter = (rect) => {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
};

const getExpectedTextPathGuideScreenPoint = (page, nodeId) => {
  return page.evaluate((targetNodeId) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const node = editor?.nodes.get(targetNodeId);
    const geometry = editor?.nodes.getGeometry(targetNodeId);
    const host = editor?.hostRef;
    const viewer = editor?.viewerRef;

    if (!(
      editor &&
      node &&
      geometry?.bbox &&
      geometry?.guide &&
      host &&
      viewer
    )) {
      return null;
    }

    const point = geometry.guide.handles.find(
      (handle) => handle.role === "position"
    )?.point;

    if (!point) {
      return null;
    }

    const bbox = geometry.bbox;
    const center = {
      x: (bbox.minX + bbox.maxX) / 2,
      y: (bbox.minY + bbox.maxY) / 2,
    };
    const rotation = ((node.transform.rotation || 0) * Math.PI) / 180;
    const scaleX = node.transform.scaleX ?? 1;
    const scaleY = node.transform.scaleY ?? 1;
    const offset = {
      x: (point.x - center.x) * scaleX,
      y: (point.y - center.y) * scaleY,
    };
    const worldPoint = {
      x:
        node.transform.x +
        center.x +
        (offset.x * Math.cos(rotation) - offset.y * Math.sin(rotation)),
      y:
        node.transform.y +
        center.y +
        (offset.x * Math.sin(rotation) + offset.y * Math.cos(rotation)),
    };
    const hostRect = host.getBoundingClientRect();
    const scrollLeft = viewer.getScrollLeft?.() || 0;
    const scrollTop = viewer.getScrollTop?.() || 0;

    return {
      x: hostRect.left + (worldPoint.x - scrollLeft) * editor.viewport.zoom,
      y: hostRect.top + (worldPoint.y - scrollTop) * editor.viewport.zoom,
    };
  }, nodeId);
};

const getActualTextPathGuideScreenPoint = (page) => {
  return page.evaluate(() => {
    const guideGroup = document.querySelector(
      '[data-testid="text-path-guide"] g'
    );
    const editor = window.__PUNCHPRESS_EDITOR__;
    const node = editor?.nodes.get("circle-node");
    const geometry = editor?.nodes.getGeometry("circle-node");

    if (!(guideGroup instanceof SVGGElement && geometry?.guide && node)) {
      return null;
    }

    const point = geometry.guide.handles.find(
      (handle) => handle.role === "position"
    )?.point;
    const svg = guideGroup.ownerSVGElement;
    const matrix = guideGroup.getScreenCTM();

    if (!(point && svg && matrix)) {
      return null;
    }

    const svgPoint = svg.createSVGPoint();
    svgPoint.x = point.x;
    svgPoint.y = point.y;
    const screenPoint = svgPoint.matrixTransform(matrix);

    return {
      x: screenPoint.x,
      y: screenPoint.y,
    };
  });
};

test(
  "resizes the circle path and repositions text along it",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    const positionHandle = page.getByTestId("text-path-handle-position");

    await expect(positionHandle).toBeVisible();

    const before = await getStateSnapshot(page);
    await resizeSelectionFromCorner(page, {
      corner: "se",
      drag: { x: 56, y: 24 },
    });
    await pauseForUi(page);

    const afterResize = await getStateSnapshot(page);
    const beforeNode = before.nodes.find((node) => node.id === "circle-node");
    const resizedNode = afterResize.nodes.find(
      (node) => node.id === "circle-node"
    );
    expect(resizedNode?.warp?.radius).toBeGreaterThan(
      beforeNode?.warp?.radius ?? 0
    );
    expect(resizedNode?.fontSize).toBe(beforeNode?.fontSize);
    expect(resizedNode?.strokeWidth).toBe(beforeNode?.strokeWidth);

    const positionBox = await positionHandle.boundingBox();

    if (!positionBox) {
      throw new Error("Missing circle position handle bounds");
    }

    await page.mouse.move(
      positionBox.x + positionBox.width / 2,
      positionBox.y + positionBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      positionBox.x + positionBox.width / 2 + 340,
      positionBox.y + positionBox.height / 2 + 340,
      { steps: 20 }
    );
    await page.mouse.up();
    await pauseForUi(page);

    const afterPosition = await getStateSnapshot(page);
    const positionedNode = afterPosition.nodes.find(
      (node) => node.id === "circle-node"
    );

    expect(positionedNode?.warp?.pathPosition).toBeGreaterThan(0.12);
    expect(positionedNode?.warp?.pathPosition).toBeLessThan(0.38);
  }
);

test(
  "rotates the circle handle as text moves around the path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    const positionHandle = page.getByTestId("text-path-handle-position");
    const guidePath = page
      .getByTestId("text-path-guide")
      .locator("path")
      .first();

    await expect(positionHandle).toBeVisible();
    await expect(guidePath).toBeVisible();

    const positionBox = await positionHandle.boundingBox();
    const beforeRotationDeg = await getHandleIconRotationDeg(positionHandle);

    if (!positionBox) {
      throw new Error("Missing circle guide or handle bounds");
    }

    await page.mouse.move(
      positionBox.x + positionBox.width / 2,
      positionBox.y + positionBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      positionBox.x + positionBox.width / 2 + 220,
      positionBox.y + positionBox.height / 2 + 140,
      { steps: 16 }
    );
    await page.mouse.up();
    await pauseForUi(page);

    const afterRotationDeg = await getHandleIconRotationDeg(positionHandle);

    expect(Math.abs(afterRotationDeg - beforeRotationDeg)).toBeGreaterThan(20);
  }
);

test(
  "does not jump the path edit selection box when resizing after rotate on the real UI path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await setViewportZoom(page, 0.14);
    await createCircleTextNodeFromUi(page);

    await rotateSelectionFromCorner(page, {
      corner: "ne",
      drag: { x: 120, y: 120 },
    });
    await pauseForUi(page);

    await page.keyboard.press("a");
    await pauseForUi(page);

    const overlay = page.locator(".canvas-single-selection");
    const target = page.locator(".canvas-text-path-target[data-node-id]");
    const handle = page.locator(
      ".canvas-single-selection .moveable-control.moveable-ne"
    );

    await expect(overlay).toBeVisible();
    await expect(target).toBeVisible();
    await expect(handle).toBeVisible();

    const beforeOverlayBox = await overlay.boundingBox();
    const beforeTargetBox = await target.boundingBox();
    const handleBox = await handle.boundingBox();

    if (!(beforeOverlayBox && beforeTargetBox && handleBox)) {
      throw new Error("Missing overlay, path target, or resize handle bounds");
    }

    const start = {
      x: handleBox.x + handleBox.width / 2,
      y: handleBox.y + handleBox.height / 2,
    };

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 18, start.y + 34, { steps: 2 });

    const duringOverlayBox = await overlay.boundingBox();
    const duringTargetBox = await target.boundingBox();

    await page.mouse.up();

    if (!(duringOverlayBox && duringTargetBox)) {
      throw new Error("Missing overlay or path target bounds during resize");
    }

    const beforeOffset = {
      x:
        beforeOverlayBox.x +
        beforeOverlayBox.width / 2 -
        (beforeTargetBox.x + beforeTargetBox.width / 2),
      y:
        beforeOverlayBox.y +
        beforeOverlayBox.height / 2 -
        (beforeTargetBox.y + beforeTargetBox.height / 2),
    };
    const duringOffset = {
      x:
        duringOverlayBox.x +
        duringOverlayBox.width / 2 -
        (duringTargetBox.x + duringTargetBox.width / 2),
      y:
        duringOverlayBox.y +
        duringOverlayBox.height / 2 -
        (duringTargetBox.y + duringTargetBox.height / 2),
    };

    expect(duringOffset.x).toBeCloseTo(beforeOffset.x, 1);
    expect(duringOffset.y).toBeCloseTo(beforeOffset.y, 1);
  }
);

test(
  "matches the circle path edit target bounds for the rotated path edit selection box on the real UI path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await setViewportZoom(page, 0.14);
    await createCircleTextNodeFromUi(page);

    await rotateSelectionFromCorner(page, {
      corner: "ne",
      drag: { x: 120, y: 120 },
    });
    await pauseForUi(page);

    await page.keyboard.press("a");
    await pauseForUi(page);

    const overlay = page.locator(".canvas-single-selection");
    const target = page.locator(".canvas-text-path-target[data-node-id]");

    await expect(overlay).toBeVisible();
    await expect(target).toBeVisible();

    const overlayBox = await overlay.boundingBox();
    const targetBox = await target.boundingBox();

    if (!(overlayBox && targetBox)) {
      throw new Error("Missing overlay or path target bounds");
    }

    const overlayCenter = getRectCenter(overlayBox);
    const targetCenter = getRectCenter(targetBox);

    expect(overlayCenter.x).toBeCloseTo(targetCenter.x, 1);
    expect(overlayCenter.y).toBeCloseTo(targetCenter.y, 1);
    expect(overlayBox.width).toBeCloseTo(targetBox.width, 1);
    expect(overlayBox.height).toBeCloseTo(targetBox.height, 1);
  }
);

test(
  "rotates a circle text node around its selected bounds center",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    const before = await waitForNodeReady(page, "circle-node");
    const beforeCenter = getRectCenter(before.elementRect);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    const after = await waitForNodeReady(page, "circle-node");
    const afterCenter = getRectCenter(after.elementRect);

    expect(Math.abs(after.rotation)).toBeGreaterThan(5);
    expect(afterCenter.x).toBeCloseTo(beforeCenter.x, 1);
    expect(afterCenter.y).toBeCloseTo(beforeCenter.y, 1);
  }
);

test(
  "keeps the selected circle guide aligned after rotating a selected node",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    const beforeExpected = await getExpectedTextPathGuideScreenPoint(
      page,
      "circle-node"
    );
    const beforeActual = await getActualTextPathGuideScreenPoint(page);

    expect(beforeExpected).not.toBeNull();
    expect(beforeActual).not.toBeNull();
    expect(beforeActual?.x).toBeCloseTo(beforeExpected?.x || 0, 1);
    expect(beforeActual?.y).toBeCloseTo(beforeExpected?.y || 0, 1);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    const afterExpected = await getExpectedTextPathGuideScreenPoint(
      page,
      "circle-node"
    );
    const afterActual = await getActualTextPathGuideScreenPoint(page);

    expect(afterExpected).not.toBeNull();
    expect(afterActual).not.toBeNull();
    expect(afterActual?.x).toBeCloseTo(afterExpected?.x || 0, 1);
    expect(afterActual?.y).toBeCloseTo(afterExpected?.y || 0, 1);
  }
);

test(
  "hides the selected circle guide only while rotating",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    const guide = page.getByTestId("text-path-guide");

    await expect(guide).toHaveCount(1);

    await rotateSelectionFromCornerWithoutRelease(page, {
      drag: { x: 140, y: 90 },
    });

    await expect(guide).toHaveCount(0);

    await page.mouse.up();
    await pauseForUi(page);

    await expect(guide).toHaveCount(1);
  }
);

test(
  "keeps the circle path overlay aligned after entering path edit on a rotated node",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    await selectNodeTool(page);
    await pauseForUi(page);

    const expected = await getExpectedTextPathGuideScreenPoint(
      page,
      "circle-node"
    );
    const actual = await getActualTextPathGuideScreenPoint(page);

    expect(expected).not.toBeNull();
    expect(actual.x).toBeCloseTo(expected?.x ?? 0, 1);
    expect(actual.y).toBeCloseTo(expected?.y ?? 0, 1);
  }
);

test(
  "keeps the rotated circle guide aligned when entering path edit",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    await selectNodeTool(page);
    await pauseForUi(page);

    const expected = await getExpectedTextPathGuideScreenPoint(
      page,
      "circle-node"
    );
    const actual = await getActualTextPathGuideScreenPoint(page);

    if (!(expected && actual)) {
      throw new Error("Missing guide points after entering path edit");
    }

    expect(actual.x).toBeCloseTo(expected.x, 1);
    expect(actual.y).toBeCloseTo(expected.y, 1);
  }
);

test(
  "centers the rotated path edit selection box on the circle guide",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    await selectNodeTool(page);
    await pauseForUi(page);

    const overlayBox = await page
      .locator(".canvas-single-selection")
      .boundingBox();
    const guidePath = page
      .getByTestId("text-path-guide")
      .locator("path")
      .first();
    const guideBounds = await guidePath.boundingBox();

    if (!(overlayBox && guideBounds)) {
      throw new Error("Missing overlay or guide bounds in path edit mode");
    }

    const selectionCenter = {
      x: overlayBox.x + overlayBox.width / 2,
      y: overlayBox.y + overlayBox.height / 2,
    };
    const guideCenter = {
      x: guideBounds.x + guideBounds.width / 2,
      y: guideBounds.y + guideBounds.height / 2,
    };

    expect(selectionCenter.x).toBeCloseTo(guideCenter.x, 1);
    expect(selectionCenter.y).toBeCloseTo(guideCenter.y, 1);
  }
);

test(
  "hides selection bounds while repositioning text on the path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    const positionHandle = page.getByTestId("text-path-handle-position");
    const moveable = page.locator(".canvas-moveable");

    await expect(positionHandle).toBeVisible();
    await expect(moveable).toHaveCount(1);

    const positionBox = await positionHandle.boundingBox();

    if (!positionBox) {
      throw new Error("Missing circle position handle bounds");
    }

    await page.mouse.move(
      positionBox.x + positionBox.width / 2,
      positionBox.y + positionBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      positionBox.x + positionBox.width / 2 + 220,
      positionBox.y + positionBox.height / 2 + 140,
      { steps: 16 }
    );

    await expect(moveable).toHaveCount(0);

    await page.mouse.up();
    await pauseForUi(page);

    await expect(moveable).toHaveCount(1);
  }
);

test(
  "keeps the circle guide stable while repositioning text on the path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    const positionHandle = page.getByTestId("text-path-handle-position");
    const guidePath = page
      .getByTestId("text-path-guide")
      .locator("path")
      .first();

    await expect(positionHandle).toBeVisible();
    await expect(guidePath).toBeVisible();

    const beforeGuideBox = await guidePath.boundingBox();
    const positionBox = await positionHandle.boundingBox();

    if (!(beforeGuideBox && positionBox)) {
      throw new Error("Missing guide or position handle bounds");
    }

    await page.mouse.move(
      positionBox.x + positionBox.width / 2,
      positionBox.y + positionBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      positionBox.x + positionBox.width / 2 + 220,
      positionBox.y + positionBox.height / 2 + 140,
      { steps: 16 }
    );

    const duringGuideBox = await guidePath.boundingBox();

    if (!duringGuideBox) {
      throw new Error("Missing guide bounds during path positioning");
    }

    expect(duringGuideBox.x).toBeCloseTo(beforeGuideBox.x, 1);
    expect(duringGuideBox.y).toBeCloseTo(beforeGuideBox.y, 1);
    expect(duringGuideBox.width).toBeCloseTo(beforeGuideBox.width, 1);
    expect(duringGuideBox.height).toBeCloseTo(beforeGuideBox.height, 1);

    await page.mouse.up();
  }
);

test(
  "keeps the rotated circle guide stable while repositioning text on the path",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    await rotateSelectionFromCorner(page, {
      drag: { x: 160, y: 100 },
    });
    await pauseForUi(page);

    await selectNodeTool(page);
    await pauseForUi(page);

    const positionHandle = page.getByTestId("text-path-handle-position");
    const guidePath = page
      .getByTestId("text-path-guide")
      .locator("path")
      .first();

    await expect(positionHandle).toBeVisible();
    await expect(guidePath).toBeVisible();

    const beforeGuideBox = await guidePath.boundingBox();
    const positionBox = await positionHandle.boundingBox();

    if (!(beforeGuideBox && positionBox)) {
      throw new Error("Missing rotated guide or position handle bounds");
    }

    await page.mouse.move(
      positionBox.x + positionBox.width / 2,
      positionBox.y + positionBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      positionBox.x + positionBox.width / 2 + 220,
      positionBox.y + positionBox.height / 2 + 140,
      { steps: 16 }
    );

    const duringGuideBox = await guidePath.boundingBox();

    if (!duringGuideBox) {
      throw new Error("Missing rotated guide bounds during path positioning");
    }

    expect(duringGuideBox.x).toBeCloseTo(beforeGuideBox.x, 1);
    expect(duringGuideBox.y).toBeCloseTo(beforeGuideBox.y, 1);
    expect(duringGuideBox.width).toBeCloseTo(beforeGuideBox.width, 1);
    expect(duringGuideBox.height).toBeCloseTo(beforeGuideBox.height, 1);

    await page.mouse.up();
  }
);

test(
  "clears hover preview when entering path edit from node hover",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    const node = page.locator('.canvas-node[data-node-id="circle-node"]');

    await node.click();
    await pauseForUi(page);

    const nodeBox = await node.boundingBox();

    if (!nodeBox) {
      throw new Error("Missing circle node bounds");
    }

    await page.mouse.move(nodeBox.x + nodeBox.width / 2, nodeBox.y + 8);
    await pauseForUi(page);
    await page.keyboard.press("a");
    await pauseForUi(page);

    await expect(page.locator(".canvas-hover-preview")).toHaveCount(0);
  }
);

test(
  "enters path edit mode when circle warp is first applied",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadPlainTextDocument(page);
    await page.locator('.canvas-node[data-node-id="plain-text-node"]').click();
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: "Delete (Delete)" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit path (E)" })
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Circle" }).click();
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: "Stop editing path (E)" })
    ).toHaveCount(0);
    await expect(page.getByTestId("text-path-handle-position")).toBeVisible();
  }
);

test(
  "exits path edit mode when circle warp is cleared",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: "Stop editing path (E)" })
    ).toHaveCount(0);
    await expect(page.getByTestId("text-path-handle-position")).toBeVisible();

    await page.getByRole("button", { name: "Clear" }).click();
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: "Stop editing path (E)" })
    ).toHaveCount(0);
    await expect(page.getByTestId("text-path-handle-position")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Delete (Delete)" })
    ).toBeVisible();
  }
);

test(
  "keeps the circle path transform target scaled with viewport zoom",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await expect(
      page.locator('.canvas-text-path-target[data-node-id="circle-node"]')
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Edit path (E)" })
    ).toHaveCount(0);
    await page.keyboard.press("a");
    await pauseForUi(page);
    await setViewportZoom(page, 0.12);
    await pauseForUi(page);

    const targetBox = await page
      .locator('.canvas-text-path-target[data-node-id="circle-node"]')
      .boundingBox();

    if (!targetBox) {
      throw new Error("Missing circle transform target bounds");
    }

    expect(targetBox.width).toBeLessThan(160);
    expect(targetBox.height).toBeLessThan(160);
  }
);

test(
  "selected circle text exposes path edit affordances",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    await expect(page.getByTestId("text-path-guide")).toBeVisible();
    const editPathButton = page.getByRole("button", {
      exact: true,
      name: "Edit path",
    });
    await expect(editPathButton).toBeVisible();

    await editPathButton.click();
    await pauseForUi(page);

    await expect
      .poll(async () => (await getStateSnapshot(page)).pathEditingNodeId)
      .toBe("circle-node");
    await expect(
      page.getByRole("button", { exact: true, name: "Done editing" })
    ).toBeVisible();
  }
);

test(
  "clicking the selected circle guide enters path edit mode",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);

    const guidePoint = await getActualTextPathGuideScreenPoint(page);

    if (!guidePoint) {
      throw new Error("Missing selected circle guide point");
    }

    await page.mouse.click(guidePoint.x, guidePoint.y);
    await pauseForUi(page);

    await expect
      .poll(async () => (await getStateSnapshot(page)).pathEditingNodeId)
      .toBe("circle-node");
  }
);

test(
  "empty circle path target click exits path edit mode",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await page.locator('.canvas-node[data-node-id="circle-node"]').click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    await expect
      .poll(async () => (await getStateSnapshot(page)).pathEditingNodeId)
      .toBe("circle-node");

    const targetBox = await page
      .locator('.canvas-text-path-target[data-node-id="circle-node"]')
      .boundingBox();

    if (!targetBox) {
      throw new Error("Missing circle path edit target");
    }

    await page.mouse.click(
      targetBox.x + targetBox.width / 2,
      targetBox.y + targetBox.height / 2
    );
    await pauseForUi(page);

    await expect
      .poll(() => getStateSnapshot(page))
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: "circle-node",
        selectedNodeIds: ["circle-node"],
      });
  }
);

test(
  "moves a selected circle path node by dragging the visible text",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);

    const node = page.locator('.canvas-node[data-node-id="circle-node"]');

    await node.click();
    await pauseForUi(page);

    const before = await getStateSnapshot(page);
    const nodeBox = await node.boundingBox();

    if (!nodeBox) {
      throw new Error("Missing circle node bounds");
    }

    const startX = nodeBox.x + nodeBox.width * 0.1;
    const startY = nodeBox.y + nodeBox.height * 0.78;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 80, startY + 40, { steps: 12 });
    await page.mouse.up();
    await pauseForUi(page);

    const after = await getStateSnapshot(page);
    const movedNode = after.nodes.find((entry) => entry.id === "circle-node");
    const beforeNode = before.nodes.find((entry) => entry.id === "circle-node");

    expect(movedNode?.x).toBeGreaterThan((beforeNode?.x || 0) + 50);
    expect(movedNode?.y).toBeGreaterThan((beforeNode?.y || 0) + 20);
  }
);

test(
  "keeps one selected circle guide visible while dragging a selected node",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);

    const node = page.locator('.canvas-node[data-node-id="circle-node"]');
    const guide = page.getByTestId("text-path-guide");

    await node.click();
    await pauseForUi(page);
    await expect(guide).toHaveCount(1);

    const beforeNodeBox = await node.boundingBox();

    if (!beforeNodeBox) {
      throw new Error("Missing circle node bounds");
    }

    const startX = beforeNodeBox.x + beforeNodeBox.width / 2;
    const startY = beforeNodeBox.y + beforeNodeBox.height / 2;
    const dragDelta = { x: 80, y: 40 };

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dragDelta.x, startY + dragDelta.y, {
      steps: 12,
    });

    await expect(guide).toHaveCount(1);

    await page.mouse.up();

    await expect(guide).toHaveCount(1);
  }
);

test(
  "moves a circle path node by dragging the visible text while path editing",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);

    const node = page.locator('.canvas-node[data-node-id="circle-node"]');

    await node.click();
    await pauseForUi(page);
    await selectNodeTool(page);
    await pauseForUi(page);

    const before = await getStateSnapshot(page);
    const nodeBox = await node.boundingBox();

    if (!nodeBox) {
      throw new Error("Missing circle node bounds");
    }

    const startX = nodeBox.x + nodeBox.width * 0.1;
    const startY = nodeBox.y + nodeBox.height * 0.78;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 80, startY + 40, { steps: 12 });
    await page.mouse.up();
    await pauseForUi(page);

    const after = await getStateSnapshot(page);
    const movedNode = after.nodes.find((entry) => entry.id === "circle-node");
    const beforeNode = before.nodes.find((entry) => entry.id === "circle-node");

    expect(movedNode?.x).toBeGreaterThan((beforeNode?.x || 0) + 50);
    expect(movedNode?.y).toBeGreaterThan((beforeNode?.y || 0) + 20);
  }
);

test(
  "keeps the path action bar visible during drag",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);

    const node = page.locator('.canvas-node[data-node-id="circle-node"]');
    await node.click();
    await pauseForUi(page);
    await expect(
      page.getByRole("button", { name: "Edit path (E)" })
    ).toHaveCount(0);
    const deleteButton = page.getByRole("button", { name: "Delete" });

    await expect(deleteButton).toHaveCount(1);

    const nodeBox = await node.boundingBox();

    if (!nodeBox) {
      throw new Error("Missing circle node bounds");
    }

    const startX = nodeBox.x + nodeBox.width / 2;
    const startY = nodeBox.y + nodeBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 80, startY + 40, { steps: 12 });

    await expect(deleteButton).toBeVisible();

    await page.mouse.up();
    await pauseForUi(page);

    await expect(deleteButton).toBeVisible();
  }
);

test(
  "shows a hover preview for circle path nodes",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadCircleDocument(page);
    await waitForNodeReady(page, "circle-node");

    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.selection.setHoveredNode("circle-node");
    });
    await pauseForUi(page);

    const hoverBox = await page.locator(".canvas-hover-preview").boundingBox();

    if (!hoverBox) {
      throw new Error("Missing hover preview bounds");
    }

    expect(hoverBox.height).toBeGreaterThan(0);
  }
);
