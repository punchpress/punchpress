import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  disableSnapping,
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
} from "./helpers/editor";
import { decodePng } from "./helpers/png";

const RASTER_COLOR = { blue: 122, green: 0, red: 230 };
const SOLID_IMAGE_SOURCE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR42mP8z8BQDwAFgwJ/lhL1WQAAAABJRU5ErkJggg==";
interface RasterPixel {
  blue: number;
  green: number;
  red: number;
}

test.use({
  deviceScaleFactor: 2,
  viewport: { height: 1024, width: 924 },
});

const createFrameDocument = () =>
  createPunchFileFromNodes([
    {
      background: "#ffffff",
      height: 5500,
      id: "frame",
      locked: false,
      name: "Frame",
      parentId: "root",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 500,
        y: 600,
      },
      type: "artboard",
      visible: true,
      width: 4500,
    },
  ] as never);

test(
  "Frame reveals Raster pixels that re-enter during one held drag",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, createFrameDocument());
    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const viewport = { x: 0, y: 0, zoom: 0.16 };

      editor?.viewerRef?.setTo?.(viewport);
      editor?.viewport.set(viewport);
      editor?.getState().setViewport(viewport);
      editor?.onViewportChange?.();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve())
      );
    });

    const frame = page.locator("[data-artboard-body]").first();
    await expect(frame).toBeVisible();
    const frameBox = await frame.boundingBox();

    if (!frameBox) {
      throw new Error("Expected rendered Frame bounds");
    }

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.selection.select("frame");
      editor?.tools.setActive("brush");
      editor?.tools.setBrushSettings(
        {
          color: "#e6007a",
          hardness: 1,
          opacity: 1,
          size: 80,
          smoothing: 0,
          spacing: 0,
        },
        "brush"
      );
    });
    const strokePoints = [
      {
        x: frameBox.x + frameBox.width * 0.5,
        y: frameBox.y + frameBox.height * 0.05,
      },
      ...Array.from({ length: 10 }, (_, index) => {
        const y = frameBox.y + frameBox.height * (0.05 + index * 0.1);
        const left = { x: frameBox.x + frameBox.width * 0.05, y };
        const right = { x: frameBox.x + frameBox.width * 0.95, y };

        return index % 2 === 0 ? [left, right] : [right, left];
      }).flat(),
    ];
    const [strokeStart, ...remainingStrokePoints] = strokePoints;

    if (!strokeStart) {
      throw new Error("Expected Brush stroke points");
    }

    await page.mouse.move(strokeStart.x, strokeStart.y);
    await disableSnapping(page);
    await page.mouse.down();
    for (const point of remainingStrokePoints) {
      await page.mouse.move(point.x, point.y, { steps: 4 });
    }
    let rasterId: string | null = null;

    await expect
      .poll(async () => {
        rasterId = await page.evaluate(
          () =>
            window.__PUNCHPRESS_EDITOR__?.nodes.all.find(
              (node) => node.type === "image" && node.parentId === "frame"
            )?.id ?? null
        );
        return rasterId;
      })
      .not.toBeNull();

    if (!rasterId) {
      throw new Error("Expected Brush-created Raster");
    }

    await page.mouse.up();
    await page.evaluate((nodeId) => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.tools.setActive("pointer");
      editor?.selection.select(nodeId);
      return new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve())
      );
    }, rasterId);
    const moveable = page.locator(".canvas-single-selection");
    await expect(moveable).toBeVisible();
    const moveableBox = await moveable.boundingBox();

    if (!moveableBox) {
      throw new Error("Expected rendered Raster selection bounds");
    }

    const start = {
      x: moveableBox.x + moveableBox.width / 2,
      y: moveableBox.y + moveableBox.height / 2,
    };
    const reentrySample = {
      x: frameBox.x + frameBox.width * 0.35,
      y: frameBox.y + frameBox.height * 0.75,
    };
    const originalTransform = await getRasterTransform(page, rasterId);
    const initialRenderState = await getRasterRenderState(page, rasterId);
    const outsideDeltaX = frameBox.x - 30 - reentrySample.x;

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();

    try {
      await page.mouse.move(start.x + outsideDeltaX, start.y, { steps: 8 });
      await waitForPaint(page);

      const outsidePixel = await samplePixel(page, {
        x: reentrySample.x + outsideDeltaX,
        y: reentrySample.y,
      });
      const outsideRenderState = await getRasterRenderState(page, rasterId);

      expect(isRasterColor(outsidePixel)).toBe(false);
      expect(outsideRenderState.node?.left).toBeLessThan(
        (initialRenderState.node?.left ?? Number.NEGATIVE_INFINITY) - 200
      );

      const reentryDeltaX = 30;

      await page.mouse.move(start.x + reentryDeltaX, start.y, { steps: 8 });
      await waitForPaint(page);

      expect(await getRasterTransform(page, rasterId)).toEqual(
        originalTransform
      );
      const reentryRenderState = await getRasterRenderState(page, rasterId);

      expect(reentryRenderState.node?.left).toBeCloseTo(
        (initialRenderState.node?.left ?? Number.NaN) + reentryDeltaX,
        1
      );

      const reenteredPixels: RasterPixel[] = [];

      for (const xRatio of [0.15, 0.35, 0.55]) {
        reenteredPixels.push(
          await samplePixel(page, {
            x: frameBox.x + frameBox.width * xRatio + reentryDeltaX,
            y: reentrySample.y,
          })
        );
      }

      expect(
        reenteredPixels.every(isRasterColor),
        JSON.stringify(reenteredPixels)
      ).toBe(true);
    } finally {
      await page.mouse.up();
    }
  }
);

test(
  "Frame reveals a mostly occluded Raster as it enters during a held drag",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 260,
          id: "frame",
          locked: false,
          name: "Frame",
          parentId: "root",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 220,
            y: 160,
          },
          type: "artboard",
          visible: true,
          width: 340,
        },
        {
          height: 180,
          id: "raster",
          name: "Raster",
          parentId: "frame",
          src: SOLID_IMAGE_SOURCE,
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 500,
            y: 200,
          },
          type: "image",
          visible: true,
          width: 200,
        },
      ] as never)
    );
    await resetViewport(page);
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.select("raster")
    );

    const rasterCanvas = page.locator(
      '[data-node-id="raster"] [data-testid="raster-resident-canvas"] canvas'
    );
    await expect(page.locator(".canvas-single-selection")).toBeVisible();
    await expect(rasterCanvas).toBeVisible();
    await rasterCanvas.evaluate((canvas) => {
      canvas.dataset.surfaceIdentity = "occluded-frame-raster";
    });

    const expectedRasterPixel = await samplePixel(page, { x: 520, y: 280 });
    const initiallyOccludedPixel = await samplePixel(page, { x: 620, y: 280 });
    const originalTransform = await getRasterTransform(page, "raster");

    expect(initiallyOccludedPixel).not.toEqual(expectedRasterPixel);

    await page.mouse.move(520, 280);
    await page.mouse.down();

    try {
      await page.mouse.move(370, 280, { steps: 8 });
      await waitForPaint(page);

      expect(await samplePixel(page, { x: 470, y: 280 })).toEqual(
        expectedRasterPixel
      );
      expect(await getRasterParentId(page, "raster")).toBe("frame");
      await expect(rasterCanvas).toHaveAttribute(
        "data-surface-identity",
        "occluded-frame-raster"
      );

      await page.mouse.move(520, 280, { steps: 8 });
      await waitForPaint(page);

      expect(await samplePixel(page, { x: 620, y: 280 })).not.toEqual(
        expectedRasterPixel
      );

      await page.mouse.move(370, 280, { steps: 8 });
      await waitForPaint(page);

      expect(await samplePixel(page, { x: 470, y: 280 })).toEqual(
        expectedRasterPixel
      );
    } finally {
      await page.mouse.up();
    }

    await waitForPaint(page);

    const committedTransform = await getRasterTransform(page, "raster");

    expect(committedTransform).toEqual({ ...originalTransform, x: 350 });
    expect(await samplePixel(page, { x: 470, y: 280 })).toEqual(
      expectedRasterPixel
    );
    expect(await getRasterParentId(page, "raster")).toBe("frame");
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.getDebugDump().selection.primaryId
      )
    ).toBe("raster");
    await expect(page.locator('[data-layer-row-id="raster"]')).toHaveAttribute(
      "data-layer-depth",
      "1"
    );
    await expect(rasterCanvas).toHaveAttribute(
      "data-surface-identity",
      "occluded-frame-raster"
    );

    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo())
    ).toBe(true);
    await waitForPaint(page);
    expect(await getRasterTransform(page, "raster")).toEqual(originalTransform);
    expect(await getRasterParentId(page, "raster")).toBe("frame");
    await expect(rasterCanvas).toHaveAttribute(
      "data-surface-identity",
      "occluded-frame-raster"
    );

    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.redo())
    ).toBe(true);
    await waitForPaint(page);
    expect(await getRasterTransform(page, "raster")).toEqual(
      committedTransform
    );
    expect(await getRasterParentId(page, "raster")).toBe("frame");
    await expect(rasterCanvas).toHaveAttribute(
      "data-surface-identity",
      "occluded-frame-raster"
    );
  }
);

test(
  "canvas drag keeps a Raster nested and clipped by its Frame",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 260,
          id: "frame",
          locked: false,
          name: "Frame",
          parentId: "root",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 220,
            y: 160,
          },
          type: "artboard",
          visible: true,
          width: 340,
        },
        {
          height: 180,
          id: "raster",
          name: "Raster",
          parentId: "frame",
          src: SOLID_IMAGE_SOURCE,
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 260,
            y: 200,
          },
          type: "image",
          visible: true,
          width: 200,
        },
      ] as never)
    );
    await resetViewport(page);
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.select("raster")
    );

    const moveable = page.locator(".canvas-single-selection");
    const rasterCanvas = page.locator(
      '[data-node-id="raster"] [data-testid="raster-resident-canvas"] canvas'
    );
    const rasterLayerRow = page.locator('[data-layer-row-id="raster"]');
    await expect(moveable).toBeVisible();
    await expect(rasterCanvas).toBeVisible();
    await expect(rasterLayerRow).toHaveAttribute("data-layer-depth", "1");
    await rasterCanvas.evaluate((canvas) => {
      canvas.dataset.surfaceIdentity = "frame-child-resident-canvas";
    });

    const moveableBox = await moveable.boundingBox();

    if (!moveableBox) {
      throw new Error("Expected Raster selection bounds");
    }

    const start = {
      x: moveableBox.x + moveableBox.width / 2,
      y: moveableBox.y + moveableBox.height / 2,
    };
    const deltaX = 260;
    const outsidePoint = { x: start.x + deltaX, y: start.y };

    await page.mouse.move(start.x, start.y);
    await disableSnapping(page);
    await page.mouse.down();
    await page.mouse.move(outsidePoint.x, outsidePoint.y, { steps: 8 });
    await waitForPaint(page);

    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.nodes.get("raster")?.parentId
      )
    ).toBe("frame");
    await expect(rasterLayerRow).toHaveAttribute("data-layer-depth", "1");
    await expect(rasterCanvas).toHaveAttribute(
      "data-surface-identity",
      "frame-child-resident-canvas"
    );
    const previewClipPath = await rasterCanvas.evaluate((canvas) =>
      // The Frame clips its layer; the Raster shell never carries a clip.
      canvas.closest<HTMLElement>("[data-render-clip]") ? "frame clip" : ""
    );
    const previewOutsidePixel = await samplePixel(page, outsidePoint);

    expect(previewClipPath).toBe("frame clip");

    await page.mouse.up();
    await waitForPaint(page);

    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.nodes.get("raster")?.parentId
      )
    ).toBe("frame");
    await expect(rasterLayerRow).toHaveAttribute("data-layer-depth", "1");
    await expect(rasterCanvas).toHaveAttribute(
      "data-surface-identity",
      "frame-child-resident-canvas"
    );
    const committedClipPath = await rasterCanvas.evaluate((canvas) =>
      // The Frame clips its layer; the Raster shell never carries a clip.
      canvas.closest<HTMLElement>("[data-render-clip]") ? "frame clip" : ""
    );

    expect(committedClipPath).toBe("frame clip");
    expect(await samplePixel(page, outsidePoint)).toEqual(previewOutsidePixel);
  }
);

test(
  "Frame drag moves its child Raster clip shell with it",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 260,
          id: "frame",
          locked: false,
          name: "Frame",
          parentId: "root",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 220,
            y: 160,
          },
          type: "artboard",
          visible: true,
          width: 340,
        },
        {
          height: 180,
          id: "raster",
          name: "Raster",
          parentId: "frame",
          src: SOLID_IMAGE_SOURCE,
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 260,
            y: 200,
          },
          type: "image",
          visible: true,
          width: 200,
        },
      ] as never)
    );
    await setViewport(page, { x: -180, y: 0, zoom: 1 });

    const frameBody = page.locator('[data-artboard-body="frame"]');
    const frameLabel = page.locator('button.canvas-node[data-node-id="frame"]');
    await expect(frameBody).toBeVisible();
    await expect(frameLabel).toBeVisible();
    await frameLabel.click();

    const initialFrameBox = await frameBody.boundingBox();
    const initialRasterState = await getRasterRenderState(page, "raster");
    const labelBox = await frameLabel.boundingBox();

    if (!(initialFrameBox && initialRasterState.shell && labelBox)) {
      throw new Error("Expected Frame and child Raster render bounds");
    }

    await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + 12);
    await page.mouse.down();

    try {
      await page.mouse.move(
        labelBox.x + labelBox.width / 2 + 48,
        labelBox.y + 56,
        { steps: 8 }
      );
      await waitForPaint(page);

      const previewFrameBox = await frameBody.boundingBox();
      const previewRasterState = await getRasterRenderState(page, "raster");

      expect(previewFrameBox?.x).toBeCloseTo(initialFrameBox.x + 48, 1);
      expect(previewRasterState.shell?.left).toBeCloseTo(
        initialRasterState.shell.left + 48,
        1
      );
    } finally {
      await page.mouse.up();
    }
  }
);

test(
  "moving a cutout beyond a rotated layer in a Frame preserves its scale after reopening",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    const saved = await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const transform = { x: 400, y: 150, rotation: 0, scaleX: 1, scaleY: 1 };
      const canvas = document.createElement("canvas");
      canvas.width = 100;
      canvas.height = 80;
      canvas.getContext("2d")?.fillRect(0, 0, 100, 80);
      editor.getState().loadNodes([
        {
          type: "artboard",
          id: "frame",
          name: "Frame",
          background: "#ffffff",
          parentId: "root",
          height: 400,
          width: 400,
          locked: false,
          visible: true,
          transform,
        },
        {
          type: "image",
          id: "tilt",
          name: "Tilt",
          assetId: "asset-tilt",
          src: canvas.toDataURL(),
          mimeType: "image/png",
          width: 100,
          height: 80,
          parentId: "frame",
          opacity: 1,
          visible: true,
          transform: {
            ...transform,
            x: 450,
            y: 210,
            rotation: 90,
            scaleX: 1.2,
            scaleY: 0.9,
          },
        },
      ]);
      editor.selection.select("tilt");
      const { pixelSelection } = editor;
      pixelSelection.selectRect({ x: 80, y: 80, width: 40, height: 40 });
      await pixelSelection.edit.begin();
      pixelSelection.edit.setValue("x", 230);
      await pixelSelection.edit.commit();
      return editor.document.serializeAsync();
    });
    await loadDocument(page, saved);
    const alpha = await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.selection.select("tilt");
      const png = await editor.pixelSelection.exportPlaneImage();
      if (!png) throw new Error("Missing frame pixels");
      const image = await createImageBitmap(png);
      const context = new OffscreenCanvas(image.width, image.height).getContext(
        "2d"
      );
      context?.drawImage(image, 0, 0);
      return [75, 100, 160, 230].map(
        (x) => context?.getImageData(x, 100, 1, 1).data[3]
      );
    });
    // Undisturbed source, cutout, gap and destination in Frame coordinates.
    expect(alpha).toEqual([255, 0, 0, 255]);
  }
);

const getRasterTransform = (page, rasterId: string) =>
  page.evaluate((nodeId) => {
    const node = window.__PUNCHPRESS_EDITOR__?.nodes.get(nodeId);

    return node?.type === "image" ? node.transform : null;
  }, rasterId);

const getRasterParentId = (page, rasterId: string) =>
  page.evaluate(
    (nodeId) => window.__PUNCHPRESS_EDITOR__?.nodes.get(nodeId)?.parentId,
    rasterId
  );

const getRasterRenderState = (page, rasterId: string) =>
  page.evaluate((nodeId) => {
    const node = document.querySelector(
      `.canvas-node[data-node-id="${nodeId}"]`
    );
    const shell = node?.closest("[data-node-shell='true']");
    const getRect = (element: Element | null | undefined) => {
      const rect = element?.getBoundingClientRect();

      return rect
        ? {
            height: rect.height,
            left: rect.left,
            top: rect.top,
            width: rect.width,
          }
        : null;
    };

    return {
      node: getRect(node),
      shell: getRect(shell),
    };
  }, rasterId);

const waitForPaint = (page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );

const samplePixel = async (page, point: { x: number; y: number }) => {
  const screenshot = await page.screenshot({
    clip: {
      height: 1,
      width: 1,
      x: Math.round(point.x),
      y: Math.round(point.y),
    },
  });
  const png = decodePng(screenshot);

  return {
    blue: png.data[2],
    green: png.data[1],
    red: png.data[0],
  };
};

const isRasterColor = (pixel: RasterPixel) => {
  return (
    Math.abs(pixel.red - RASTER_COLOR.red) <= 2 &&
    Math.abs(pixel.green - RASTER_COLOR.green) <= 2 &&
    Math.abs(pixel.blue - RASTER_COLOR.blue) <= 2
  );
};
