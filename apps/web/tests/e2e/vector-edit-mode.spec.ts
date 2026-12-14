import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  clickNodeCenter,
  doubleClickNodeCenter,
  findEmptyCanvasPoint,
} from "./helpers/canvas";
import { getStateSnapshot, gotoEditor, loadDocument } from "./helpers/editor";

const loadVectorEditModeDocument = async (page) => {
  await loadDocument(
    page,
    createPunchFileFromNodes([
      {
        id: "vector-a",
        name: "Vector A",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "round",
              join: "round",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-a-path-1",
        parentId: "vector-a",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: 90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: 90 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 420,
          y: 280,
        },
        type: "path",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "round",
              join: "round",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-a-path-2",
        parentId: "vector-a",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -100, y: -70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 100, y: -70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 100, y: 70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -100, y: 70 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 760,
          y: 280,
        },
        type: "path",
        visible: true,
      },
      {
        id: "vector-b",
        name: "Vector B",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "round",
              join: "round",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-b-path-1",
        parentId: "vector-b",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -90, y: -70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 90, y: -70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 90, y: 70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -90, y: 70 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 920,
          y: 280,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );

  await expect(
    page.locator(".canvas-node[data-node-id='vector-a']")
  ).toBeVisible();
  await expect(
    page.locator(".canvas-node[data-node-id='vector-b']")
  ).toBeVisible();
};

const getCanvasPointClientPoint = async (page, point) => {
  const clientPoint = await page.evaluate((nextPoint) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const host = editor?.hostRef;
    const viewer = editor?.viewerRef;

    if (!(host && viewer && nextPoint)) {
      return null;
    }

    const rect = host.getBoundingClientRect();

    return {
      x:
        rect.left +
        (nextPoint.x - viewer.getScrollLeft()) * editor.viewport.zoom,
      y:
        rect.top + (nextPoint.y - viewer.getScrollTop()) * editor.viewport.zoom,
    };
  }, point);

  if (!clientPoint) {
    throw new Error("Missing client point for canvas coordinate");
  }

  return clientPoint;
};

const getPathLocalPointClientPoint = async (page, nodeId, localPoint) => {
  const clientPoint = await page.evaluate(
    ({ currentNodeId, point }) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const host = editor?.hostRef;
      const viewer = editor?.viewerRef;
      const node = editor?.nodes.get(currentNodeId);
      const bbox = editor?.nodes.getRenderGeometry(currentNodeId)?.bbox;

      if (!(editor && host && viewer && node && bbox && point)) {
        return null;
      }

      const center = {
        x: (bbox.minX + bbox.maxX) / 2,
        y: (bbox.minY + bbox.maxY) / 2,
      };
      const scaleX = node.transform.scaleX ?? 1;
      const scaleY = node.transform.scaleY ?? 1;
      const rotation = ((node.transform.rotation || 0) * Math.PI) / 180;
      const scaledPoint = {
        x: (point.x - center.x) * scaleX,
        y: (point.y - center.y) * scaleY,
      };
      const worldPoint = {
        x:
          node.transform.x +
          center.x +
          scaledPoint.x * Math.cos(rotation) -
          scaledPoint.y * Math.sin(rotation),
        y:
          node.transform.y +
          center.y +
          scaledPoint.x * Math.sin(rotation) +
          scaledPoint.y * Math.cos(rotation),
      };
      const rect = host.getBoundingClientRect();

      return {
        x:
          rect.left +
          (worldPoint.x - viewer.getScrollLeft()) * editor.viewport.zoom,
        y:
          rect.top +
          (worldPoint.y - viewer.getScrollTop()) * editor.viewport.zoom,
      };
    },
    { currentNodeId: nodeId, point: localPoint }
  );

  if (!clientPoint) {
    throw new Error(`Missing client point for path node ${nodeId}`);
  }

  return clientPoint;
};

const loadTransformedSubtractCompoundDocument = async (page) => {
  await loadDocument(
    page,
    createPunchFileFromNodes([
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#111111", kind: "solid" },
            },
          ],
          strokes: [],
        },
        fillRule: "nonzero",
        id: "compound-square",
        parentId: "root",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -80, y: -80 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 80, y: -80 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 80, y: 80 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -80, y: 80 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 430,
          y: 300,
        },
        type: "path",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [],
        },
        fillRule: "nonzero",
        id: "compound-triangle",
        parentId: "root",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -60, y: 60 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 60, y: 60 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 0, y: -70 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 430,
          y: 300,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );

  await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    editor?.selection.set(["compound-square", "compound-triangle"]);
    editor?.document.paths.makeCompound();
    editor?.document.paths.setComposition(editor.selection.id, "subtract");
    editor?.selection.transform.rotateBy({ deltaRotation: 32 });
    void editor?.selection.transform.resizeFromCorner({
      corner: "se",
      scale: 1.35,
    });
  });

  await expect(
    page
      .locator(".canvas-node[data-node-id='compound-square']")
      .or(page.locator(".canvas-node[data-node-id='compound-triangle']"))
  ).toHaveCount(0);
  await expect(page.locator(".canvas-node[data-node-id]")).toHaveCount(1);
};

test(
  "clicking another contour in the same vector keeps the vector edit session active",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: "vector-a",
        selectedNodeIds: ["vector-a"],
      });
    await doubleClickNodeCenter(page, "vector-a");

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-2",
        selectedNodeId: "vector-a-path-2",
        selectedNodeIds: ["vector-a-path-2"],
      });

    const targetPoint = await getCanvasPointClientPoint(page, {
      x: 760,
      y: 280,
    });
    await page.mouse.click(targetPoint.x, targetPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-2",
        selectedNodeId: "vector-a-path-2",
        selectedNodeIds: ["vector-a-path-2"],
      });
  }
);

test(
  "clicking a different contour in the same vector switches the active path edit target",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await doubleClickNodeCenter(page, "vector-a");

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-2",
        selectedNodeId: "vector-a-path-2",
        selectedNodeIds: ["vector-a-path-2"],
      });

    const targetPoint = await getCanvasPointClientPoint(page, {
      x: 420,
      y: 280,
    });
    await page.mouse.click(targetPoint.x, targetPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        activeTool: "node",
        pathEditingNodeId: "vector-a-path-1",
        selectedNodeId: "vector-a-path-1",
        selectedNodeIds: ["vector-a-path-1"],
      });
  }
);

test(
  "double-clicking a specific contour enters path editing on that contour",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: "vector-a",
        selectedNodeIds: ["vector-a"],
      });

    const targetPoint = await getCanvasPointClientPoint(page, {
      x: 420,
      y: 280,
    });
    await page.mouse.dblclick(targetPoint.x, targetPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-1",
        selectedNodeId: "vector-a-path-1",
        selectedNodeIds: ["vector-a-path-1"],
      });
  }
);

test(
  "transformed subtract compound direct selection uses transformed child hit targets",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadTransformedSubtractCompoundDocument(page);

    const compoundNodeId = await page
      .locator(".canvas-node[data-node-id]")
      .first()
      .getAttribute("data-node-id");

    expect(compoundNodeId).toBeTruthy();
    if (!compoundNodeId) {
      return;
    }

    await page.evaluate((nodeId) => {
      window.__PUNCHPRESS_EDITOR__?.selection.select(nodeId);
    }, compoundNodeId);

    const transformedSquarePoint = await getPathLocalPointClientPoint(
      page,
      "compound-square",
      { x: -70, y: 0 }
    );

    await page.mouse.dblclick(
      transformedSquarePoint.x,
      transformedSquarePoint.y
    );

    await expect
      .poll(() => getStateSnapshot(page))
      .toMatchObject({
        pathEditingNodeId: "compound-square",
        selectedNodeId: "compound-square",
        selectedNodeIds: ["compound-square"],
      });

    const transformedTrianglePoint = await getPathLocalPointClientPoint(
      page,
      "compound-triangle",
      { x: 0, y: 40 }
    );

    await page.mouse.click(
      transformedTrianglePoint.x,
      transformedTrianglePoint.y
    );

    await expect
      .poll(() => getStateSnapshot(page))
      .toMatchObject({
        pathEditingNodeId: "compound-triangle",
        selectedNodeId: "compound-triangle",
        selectedNodeIds: ["compound-triangle"],
      });

    await page.mouse.click(transformedSquarePoint.x, transformedSquarePoint.y);

    await expect
      .poll(() => getStateSnapshot(page))
      .toMatchObject({
        pathEditingNodeId: "compound-square",
        selectedNodeId: "compound-square",
        selectedNodeIds: ["compound-square"],
      });

    const staleUntransformedSquareCornerPoint = await getCanvasPointClientPoint(
      page,
      {
        x: 350,
        y: 220,
      }
    );

    await page.mouse.click(
      staleUntransformedSquareCornerPoint.x,
      staleUntransformedSquareCornerPoint.y
    );

    await expect
      .poll(() => getStateSnapshot(page))
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: compoundNodeId,
        selectedNodeIds: [compoundNodeId],
      });
  }
);

test(
  "clicking another vector while path editing jumps directly into editing that vector",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await doubleClickNodeCenter(page, "vector-a");

    await clickNodeCenter(page, "vector-b");

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-b-path-1",
        selectedNodeId: "vector-b-path-1",
        selectedNodeIds: ["vector-b-path-1"],
      });
  }
);

test(
  "empty canvas click exits path editing before clearing the vector selection",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await doubleClickNodeCenter(page, "vector-a");
    const blankPoint = await findEmptyCanvasPoint(page);

    await page.mouse.click(blankPoint.x, blankPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: "vector-a",
        selectedNodeIds: ["vector-a"],
      });

    await page.mouse.click(blankPoint.x, blankPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: null,
        selectedNodeId: null,
        selectedNodeIds: [],
      });
  }
);

test(
  "path editing hover preview switches to a blue path-outline preview for another vector",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await doubleClickNodeCenter(page, "vector-a");

    const targetPoint = await getCanvasPointClientPoint(page, {
      x: 920,
      y: 280,
    });
    await page.mouse.move(targetPoint.x, targetPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-2",
      });

    await expect(
      page.locator(".canvas-hover-preview[data-preview-kind='path'] svg path")
    ).toHaveCount(1);
    await expect(
      page.locator(".canvas-hover-preview[data-preview-kind='bounds']")
    ).toHaveCount(0);
    await expect
      .poll(() => {
        return page
          .locator(".canvas-hover-preview[data-preview-kind='path']")
          .evaluate((element) => {
            const styles = getComputedStyle(element);

            return {
              borderTopWidth: styles.borderTopWidth,
              boxShadow: styles.boxShadow,
            };
          });
      })
      .toEqual({
        borderTopWidth: "0px",
        boxShadow: "none",
      });
  }
);

test(
  "path editing hover preview appears for a sibling contour in the same vector",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);
    await clickNodeCenter(page, "vector-a");
    await doubleClickNodeCenter(page, "vector-a");

    const targetPoint = await getCanvasPointClientPoint(page, {
      x: 420,
      y: 280,
    });
    await page.mouse.move(targetPoint.x, targetPoint.y);

    await expect
      .poll(() => {
        return getStateSnapshot(page);
      })
      .toMatchObject({
        pathEditingNodeId: "vector-a-path-2",
      });

    await expect(
      page.locator(".canvas-hover-preview[data-preview-kind='path'] svg path")
    ).toHaveCount(1);
    await expect(
      page.locator(".canvas-hover-preview[data-preview-kind='bounds']")
    ).toHaveCount(0);
  }
);

test(
  "layers panel shows contour rows for a multi-contour vector",
  { tag: ["@vector"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorEditModeDocument(page);

    await expect(page.getByRole("button", { name: "Vector A" })).toBeVisible();
    await expect(
      page.locator('[data-layer-node-id="vector-a-path-1"]')
    ).toBeVisible();
    await expect(
      page.locator('[data-layer-node-id="vector-a-path-2"]')
    ).toBeVisible();
  }
);
