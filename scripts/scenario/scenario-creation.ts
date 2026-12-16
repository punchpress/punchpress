import {
  expectCheck,
  findEmptyCanvasPoint,
  getScenarioState,
  nodeIdsByType,
} from "./actions";
import { assertPenContour } from "./scenario-assertions";
import type { ScenarioContext } from "./scenario-types";

const waitFor = (page: ScenarioContext["page"], predicate: () => boolean) =>
  page.waitForFunction(predicate);

const findPenPoints = (page: ScenarioContext["page"]) =>
  page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const viewer = editor?.viewerRef;
    const host = editor?.hostRef;
    if (!(editor && viewer && host)) {
      return null;
    }

    const hostRect = host.getBoundingClientRect();
    const toCanvasPoint = (point: { x: number; y: number }) => ({
      x:
        viewer.getScrollLeft() +
        (point.x - hostRect.left) / editor.viewport.zoom,
      y:
        viewer.getScrollTop() + (point.y - hostRect.top) / editor.viewport.zoom,
    });
    const isCanvasSurface = (point: { x: number; y: number }) => {
      const target = document.elementFromPoint(point.x, point.y);
      return (
        target instanceof Element &&
        Boolean(target.closest(".canvas-surface, .canvas-vector-paper")) &&
        !target.closest("aside, [data-node-id], .canvas-moveable")
      );
    };
    const isEngineBlank = (point: { x: number; y: number }) => {
      const canvasPoint = toCanvasPoint(point);
      return editor.nodes.all.every((node) => {
        if (
          node.type === "artboard" ||
          node.type === "group" ||
          !editor.nodes.isEffectivelyVisible(node.id) ||
          ("locked" in node && node.locked)
        ) {
          return true;
        }
        return !editor.nodes.hitTestPoint(node.id, canvasPoint);
      });
    };

    for (let x = 96; x <= window.innerWidth - 220; x += 64) {
      for (let y = 96; y <= window.innerHeight - 220; y += 64) {
        const points = [
          { x, y },
          { x: x + 120, y: y + 20 },
          { x: x + 40, y: y + 140 },
        ];
        if (
          points.every(
            (point) => isCanvasSurface(point) && isEngineBlank(point)
          )
        ) {
          return points;
        }
      }
    }

    return null;
  });

const nodeIds = (
  state: Awaited<ReturnType<typeof getScenarioState>>,
  type: string
) => nodeIdsByType(state, type).sort();

export const vectorPen = async ({
  checkpoint,
  checks,
  page,
}: ScenarioContext) => {
  const before = await getScenarioState(page);
  const points = await findPenPoints(page);
  if (!points) {
    throw new Error("Missing three-point blank canvas area for Pen");
  }
  const start = points[0];

  await page.keyboard.press("p");
  await waitFor(
    page,
    () => window.__PUNCHPRESS_EDITOR__?.getDebugDump()?.tool === "pen"
  );
  expectCheck(
    checks,
    "P shortcut activates the Pen tool",
    (await getScenarioState(page)).activeTool,
    "pen"
  );
  for (const point of points) {
    await page.mouse.click(point.x, point.y);
  }
  await page.mouse.click(start.x, start.y);
  await waitFor(page, () =>
    Boolean(window.__PUNCHPRESS_EDITOR__?.getDebugDump()?.editing?.pathNodeId)
  );
  const after = await getScenarioState(page);
  const beforePathIds = nodeIdsByType(before, "path");
  const afterPathIds = nodeIdsByType(after, "path");
  const contourPathId = afterPathIds.find((id) => !beforePathIds.includes(id));
  const contour = await page.evaluate((pathId) => {
    const node = pathId
      ? window.__PUNCHPRESS_EDITOR__?.nodes.get(pathId)
      : null;
    if (!node || node.type !== "path") {
      return null;
    }
    return {
      closed: node.contours[0]?.closed === true,
      contourCount: node.contours.length,
      segmentCount: node.contours[0]?.segments.length || 0,
    };
  }, contourPathId || null);
  assertPenContour(checks, {
    afterPathIds,
    beforePathIds,
    contour,
    pathEditingNodeId: after.pathEditingNodeId,
  });
  expectCheck(
    checks,
    "Pen remains active after contour authoring",
    after.activeTool,
    "pen"
  );
  await checkpoint("03-pen-contour");
  await page.keyboard.press("Escape");
};

export const placementCancel = async ({
  checkpoint,
  checks,
  page,
}: ScenarioContext) => {
  const before = await getScenarioState(page);
  const beforeShapes = nodeIds(before, "shape");
  const start = await findEmptyCanvasPoint(page);
  const viewport = await page.evaluate(() => ({
    height: window.innerHeight,
    width: window.innerWidth,
  }));
  const end = {
    x: Math.min(start.x + 220, viewport.width - 36),
    y: Math.min(start.y + 160, viewport.height - 36),
  };

  await page.keyboard.press("r");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await checkpoint("04-placement-mid-gesture");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  const cancelled = await getScenarioState(page);
  expectCheck(
    checks,
    "Escape cancels held shape placement",
    {
      activeTool: cancelled.activeTool,
      shapes: nodeIds(cancelled, "shape"),
    },
    { activeTool: "pointer", shapes: beforeShapes }
  );

  const followUp = {
    x: Math.max(36, Math.min(start.x + 300, viewport.width - 36)),
    y: Math.max(36, Math.min(start.y + 220, viewport.height - 36)),
  };
  await page.keyboard.press("r");
  await page.mouse.click(followUp.x, followUp.y);
  await waitFor(
    page,
    () => window.__PUNCHPRESS_EDITOR__?.getDebugDump()?.tool === "pointer"
  );
  const placed = await getScenarioState(page);
  expectCheck(
    checks,
    "a later rectangle placement still commits",
    {
      activeTool: placed.activeTool,
      shapeCount: placed.nodes.filter((node) => node.type === "shape").length,
    },
    { activeTool: "pointer", shapeCount: beforeShapes.length + 1 }
  );
  await checkpoint("05-placement-after-cancel");
};
