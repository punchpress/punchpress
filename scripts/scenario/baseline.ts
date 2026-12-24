import type { Page } from "@playwright/test";
import { expectCheck, getScenarioState, type CheckRecord } from "./actions";
import { getBridgeSnapshot } from "./recording";
import { STRESS_IDS } from "./stress-fixture-ids";

export const verifyStressFixture = async (
  page: Page,
  checks: CheckRecord[]
) => {
  const state = await getScenarioState(page);
  const bridge = await getBridgeSnapshot(page);
  const requiredIds = [
    STRESS_IDS.artboards[0],
    STRESS_IDS.artboards[1],
    STRESS_IDS.artboards[2],
    STRESS_IDS.compound,
    STRESS_IDS.editable,
    STRESS_IDS.selection,
    STRESS_IDS.reparent,
    STRESS_IDS.save,
  ];
  const nodeIds = new Set(state.nodes.map((node) => node.id));
  const samples = [STRESS_IDS.save, "detail-mask-shape", "back-badge"];
  const artwork = await page.evaluate(
    ({ artboards, samples }) => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      return samples.filter((id, index) => {
        const frame = editor?.nodes.getWorldBounds(artboards[index]);
        const bounds = editor?.nodes.getWorldBounds(id);
        return (
          frame &&
          bounds &&
          bounds.minX < frame.maxX &&
          bounds.maxX > frame.minX &&
          bounds.minY < frame.maxY &&
          bounds.maxY > frame.minY
        );
      });
    },
    { artboards: STRESS_IDS.artboards, samples }
  );
  const features = await page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    const clipOverlay = editor?.nodes.get("clip-overlay");
    const maskedRaster = editor?.nodes.get("masked-raster");
    const heroTitle = editor?.nodes.get("hero-title");
    return {
      clipped: Boolean(
        clipOverlay && "clipped" in clipOverlay && clipOverlay.clipped
      ),
      hidden: editor?.nodes.get("hidden-shape")?.visible === false,
      locked: editor?.nodes.get("stress-back")?.locked === true,
      masked: Boolean(
        maskedRaster && "mask" in maskedRaster && maskedRaster.mask
      ),
      warped: heroTitle?.type === "text" && heroTitle.warp.kind !== "none",
    };
  });

  expectCheck(
    checks,
    "fixture opens through the native file bridge",
    bridge.openCalls,
    1
  );
  expectCheck(
    checks,
    "fixture opens clean",
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.document.isDirty),
    false
  );
  expectCheck(
    checks,
    "fixture contains three artboards",
    state.nodes.filter((node) => node.type === "artboard").length,
    3
  );
  expectCheck(
    checks,
    "fixture artwork intersects each of its three artboards",
    artwork,
    samples
  );
  expectCheck(
    checks,
    "fixture contains the detailed vector stress set",
    state.nodes.filter((node) => node.type === "path").length,
    248
  );
  expectCheck(
    checks,
    "fixture preserves required stress nodes",
    requiredIds.every((id) => nodeIds.has(id)),
    true
  );
  expectCheck(
    checks,
    "fixture preserves masks, clipping, hidden layers, locks, and warped text",
    features,
    {
      clipped: true,
      hidden: true,
      locked: true,
      masked: true,
      warped: true,
    }
  );
};
