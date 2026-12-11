import { expect, test } from "@playwright/test";
import { PERF_COUNTERS } from "@punchpress/engine";
import { gotoEditor } from "../e2e/helpers/editor";
import {
  getCompletedBenchmarkResult,
  getPerformanceSnapshot,
  openPerformanceHud,
  triggerPerformanceBenchmark,
  waitForBenchmarkCompletion,
} from "./helpers/idle-slow-frame";

test.describe.configure({ mode: "serial" });
test.beforeEach(() => {
  test.setTimeout(120_000);
});

test("cold new-layer brush stroke starts synchronously with zero blank-PNG decodes or autosave stalls", async ({
  page,
}) => {
  await gotoEditor(page);
  await openPerformanceHud(page);
  await triggerPerformanceBenchmark(page, "raster-new-layer-brush-cold");
  await waitForBenchmarkCompletion({
    page,
    timeoutMs: 120_000,
  });

  const snapshot = await getPerformanceSnapshot(page);
  const result = getCompletedBenchmarkResult(
    snapshot,
    "raster-new-layer-brush-cold"
  );

  expect(result).not.toBeNull();
  expect(result?.error).toBeNull();

  const counters = result?.counters ?? {};

  // Verify real work actually ran inside the timed window.
  expect(counters[PERF_COUNTERS.rasterStrokeDabs] ?? 0).toBeGreaterThan(0);

  // Structural invariants: no sync toDataURL, no blank PNG decode, no frame lag
  // on first dab, and no autosave serialization hijacking the stroke.
  expect(counters[PERF_COUNTERS.rasterSurfaceSyncEncodeCount] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.rasterSurfaceEncodeCount] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.rasterSurfaceDecodeCount] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.rasterStrokeVisualLagFrames] ?? 0).toBe(0);
  expect(counters[PERF_COUNTERS.autosaveSerializeCount] ?? 0).toBe(0);
});
