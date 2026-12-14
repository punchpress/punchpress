import { expect, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  createSolidAppearance,
  PERF_COUNTERS,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor } from "../e2e/helpers/editor";
import {
  getCompletedBenchmarkResult,
  getPerformanceSnapshot,
  openPerformanceHud,
  triggerPerformanceBenchmark,
  waitForBenchmarkCompletion,
} from "./helpers/idle-slow-frame";

test.describe.configure({ mode: "serial" });

test("idle comments, collaborators, and pixel-selection overlays do zero renders during drag", async ({
  page,
}) => {
  await gotoEditor(page);
  await openPerformanceHud(page);
  await triggerPerformanceBenchmark(page, "text-nodes-dragging-50");
  await waitForBenchmarkCompletion({
    page,
    timeoutMs: 120_000,
  });

  const snapshot = await getPerformanceSnapshot(page);
  const result = getCompletedBenchmarkResult(
    snapshot,
    "text-nodes-dragging-50"
  );

  expect(result).not.toBeNull();
  expect(result?.error).toBeNull();

  const counters = result?.counters ?? {};

  expect(result?.nodeStats.selectedNodeCount).toBe(50);
  expect(counters[PERF_COUNTERS.renderCommentsOverlay] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.renderCollaboratorsOverlay] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.renderPixelSelectionOverlay] ?? 0).toBe(0);
});

test("dragging an unrelated layer does not repaint a masked composite layer", async ({
  page,
}) => {
  const frame = createDefaultArtboardNode("Frame");
  const maskedShape = createDefaultShapeNode("polygon");
  const unrelatedShape = createDefaultShapeNode("polygon");
  const documentContents = createPunchFileFromNodes([
    {
      ...frame,
      height: 800,
      id: "idle-gate-frame",
      transform: { ...frame.transform, x: 0, y: 0 },
      width: 1000,
    },
    {
      ...maskedShape,
      appearance: createSolidAppearance({ fill: "#3b82f6" }),
      height: 240,
      id: "idle-gate-masked",
      parentId: "idle-gate-frame",
      transform: { ...maskedShape.transform, x: 80, y: 80 },
      width: 240,
    },
    {
      ...unrelatedShape,
      appearance: createSolidAppearance({ fill: "#ef4444" }),
      height: 120,
      id: "idle-gate-other",
      parentId: "idle-gate-frame",
      transform: { ...unrelatedShape.transform, x: 500, y: 200 },
      width: 120,
    },
  ] as never[]);

  await gotoEditor(page);
  await openPerformanceHud(page);

  const compositePaintsDuringDrag = await page.evaluate(async (contents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const controller = window.__PUNCHPRESS_PERF__;

    if (!(editor && controller)) {
      throw new Error("Editor performance handles are unavailable");
    }

    editor.document.load(contents);
    editor.viewport.moveTo({ x: 500, y: 400, zoom: 0.7 });
    editor.selection.select("idle-gate-masked");
    editor.appearance.masks.add("reveal", "idle-gate-masked");

    const waitFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    // Let the initial composite mount paint settle.
    await waitFrame();
    await waitFrame();
    await waitFrame();

    const beforeCounters = controller.getSnapshot().counters ?? {};
    const beforePaints = beforeCounters["render.compositePaint.count"] ?? 0;

    // Drag the unrelated shape for 12 frames.
    editor.selection.select("idle-gate-other");
    const session = editor.selection.transform.beginDrag({
      nodeIds: ["idle-gate-other"],
    });
    for (let index = 1; index <= 12; index += 1) {
      editor.selection.transform.updateDrag(session, {
        offset: { x: index * 12, y: index * 6 },
        snap: false,
      });
      await waitFrame();
    }
    editor.selection.transform.endDrag(session);
    await waitFrame();
    await waitFrame();

    const afterCounters = controller.getSnapshot().counters ?? {};
    const afterPaints = afterCounters["render.compositePaint.count"] ?? 0;

    return afterPaints - beforePaints;
  }, documentContents);

  expect(compositePaintsDuringDrag).toBe(0);
});
