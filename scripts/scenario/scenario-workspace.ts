import { clickNodeCenter } from "../../apps/web/tests/e2e/helpers/canvas";
import { getNodeSnapshot } from "../../apps/web/tests/e2e/helpers/editor";
import {
  dragAndReadNode,
  expectCheck,
  expectClose,
  getScenarioState,
} from "./actions";
import { getBridgeSnapshot } from "./recording";
import { assertSaveMove } from "./scenario-assertions";
import type { ScenarioContext } from "./scenario-types";
import { STRESS_IDS } from "./stress-fixture-ids";

const waitFor = (page: ScenarioContext["page"], predicate: () => boolean) =>
  page.waitForFunction(predicate);

export const artboardReparent = async ({
  checkpoint,
  checks,
  page,
}: ScenarioContext) => {
  await page.evaluate(() => {
    window.__PUNCHPRESS_EDITOR__?.viewport.moveTo({
      x: -180,
      y: -80,
      zoom: 0.75,
    });
  });
  const before = await getScenarioState(page);
  const source = before.nodes.find((node) => node.id === STRESS_IDS.reparent);
  if (!source) {
    throw new Error("Reparent target is missing");
  }
  expectCheck(
    checks,
    "target starts on the hero artboard",
    source.parentId,
    STRESS_IDS.artboards[0]
  );

  await dragAndReadNode(page, STRESS_IDS.reparent, { x: 520, y: 280 });
  const moved = await getScenarioState(page);
  const movedNode = moved.nodes.find((node) => node.id === STRESS_IDS.reparent);
  expectCheck(
    checks,
    "dragging outside all artboards reparents to the canvas",
    movedNode?.parentId,
    "root"
  );
  await checkpoint("06-artboard-reparent");

  await page.keyboard.press("ControlOrMeta+z");
  await waitFor(
    page,
    () =>
      window.__PUNCHPRESS_EDITOR__?.nodes.get("reparent-target")?.parentId ===
      "stress-hero"
  );
  const undone = await getScenarioState(page);
  expectCheck(
    checks,
    "undo restores the artboard parent",
    undone.nodes.find((node) => node.id === STRESS_IDS.reparent)?.parentId,
    STRESS_IDS.artboards[0]
  );
  expectCheck(
    checks,
    "undo consumes the single reparent history step",
    undone.canUndo,
    false
  );
};

export const saveReopen = async ({
  checkpoint,
  checks,
  page,
}: ScenarioContext) => {
  await clickNodeCenter(page, STRESS_IDS.save);
  const before = await getNodeSnapshot(page, STRESS_IDS.save);
  if (!before?.elementRect) {
    throw new Error("Save target is not rendered");
  }
  const moved = await dragAndReadNode(page, STRESS_IDS.save, {
    x: -80,
    y: 110,
  });
  if (!moved.after) {
    throw new Error("Save target did not move");
  }
  const dirtyBeforeSave = await page.evaluate(
    () => window.__PUNCHPRESS_EDITOR__?.document.isDirty === true
  );
  assertSaveMove(checks, {
    after: { x: moved.after.x, y: moved.after.y },
    before: { x: before.x, y: before.y },
    dirtyBeforeSave,
  });
  await checkpoint("07-before-save");

  await page.keyboard.press("ControlOrMeta+s");
  await page.waitForFunction(() => {
    const bridge = (
      window as typeof window & {
        __PUNCHPRESS_SCENARIO__?: { snapshot: () => { saveCalls: number } };
      }
    ).__PUNCHPRESS_SCENARIO__;
    return Boolean(
      bridge?.snapshot().saveCalls &&
      !window.__PUNCHPRESS_EDITOR__?.document.isDirty
    );
  });
  const saved = await getBridgeSnapshot(page);
  expectCheck(
    checks,
    "native Save writes a design payload",
    saved.saveCalls,
    1
  );
  expectCheck(
    checks,
    "native Save records non-empty bytes",
    saved.savedBytes > 0,
    true
  );
  expectCheck(
    checks,
    "native Save clears dirty state",
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.document.isDirty),
    false
  );

  const originalEditor = await page.evaluateHandle(
    () => window.__PUNCHPRESS_EDITOR__
  );
  await page.keyboard.press("ControlOrMeta+w");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page
    .getByTestId("canvas-stage")
    .waitFor({ state: "visible", timeout: 60_000 });
  await waitFor(page, () =>
    Boolean(window.__PUNCHPRESS_EDITOR__?.nodes.get("stress-hero"))
  );
  const freshEditor = await originalEditor.evaluate(
    (previous) => previous !== window.__PUNCHPRESS_EDITOR__
  );
  await originalEditor.dispose();
  expectCheck(
    checks,
    "Open loads the saved design into a fresh editor",
    freshEditor,
    true
  );
  const reopened = await getBridgeSnapshot(page);
  const reopenedState = await getScenarioState(page);
  const reopenedNode = reopenedState.nodes.find(
    (node) => node.id === STRESS_IDS.save
  );
  expectCheck(
    checks,
    "reopen restores the saved layer",
    reopenedNode?.id ?? null,
    STRESS_IDS.save
  );
  if (!reopenedNode) return;
  expectCheck(
    checks,
    "Open reads the saved design through the native bridge",
    reopened.openCalls,
    2
  );
  expectClose(
    checks,
    "reopened node keeps saved x",
    reopenedNode.x,
    moved.after.x,
    1
  );
  expectClose(
    checks,
    "reopened node keeps saved y",
    reopenedNode.y,
    moved.after.y,
    1
  );
  expectCheck(
    checks,
    "reopened node x remains changed",
    Math.abs(reopenedNode.x - before.x) > 1,
    true
  );
  expectCheck(
    checks,
    "reopened node y remains changed",
    Math.abs(reopenedNode.y - before.y) > 1,
    true
  );
  expectCheck(
    checks,
    "reopened design is clean",
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.document.isDirty),
    false
  );
  expectCheck(
    checks,
    "reopened design keeps all three artboards",
    reopenedState.nodes.filter((node) => node.type === "artboard").length,
    3
  );
  await checkpoint("08-after-reopen");
};
