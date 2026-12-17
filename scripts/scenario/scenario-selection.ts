import {
  disableSnapping,
  getNodeSnapshot,
  getSelectionSnapshot,
} from "../../apps/web/tests/e2e/helpers/editor";
import {
  dragAndReadNode,
  expectCheck,
  expectClose,
  getNodeInspection as getScenarioNodeInspection,
  getScenarioState,
} from "./actions";
import { assertAltDuplicate } from "./scenario-assertions";
import type { ScenarioContext } from "./scenario-types";
import { STRESS_IDS } from "./stress-fixture-ids";

const waitFor = (page: ScenarioContext["page"], predicate: () => boolean) =>
  page.waitForFunction(predicate);

export const selectionModifiers = async ({
  checkpoint,
  checks,
  page,
}: ScenarioContext) => {
  const before = await getNodeSnapshot(page, STRESS_IDS.selection);
  if (!before?.elementRect) {
    throw new Error("Selection target is not rendered");
  }

  await page.mouse.click(
    before.elementRect.x + before.elementRect.width * 0.18,
    before.elementRect.y + before.elementRect.height / 2
  );
  const selection = await getSelectionSnapshot(page);
  expectCheck(
    checks,
    "selection target is selected through the canvas",
    selection.selectedNodeIds,
    [STRESS_IDS.selection]
  );

  const start = {
    x: before.elementRect.x + before.elementRect.width / 2,
    y: before.elementRect.y + before.elementRect.height / 2,
  };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 120, start.y + 25, { steps: 8 });
  await page.keyboard.down("Shift");
  await page.mouse.up();
  await page.keyboard.up("Shift");
  const moved = await getNodeSnapshot(page, STRESS_IDS.selection);
  if (!moved) throw new Error("Selection target missing after drag");
  const zoom = (await getScenarioState(page)).zoom;
  expectClose(
    checks,
    "Shift drag moves on one screen axis",
    moved.x - before.x,
    120 / zoom
  );
  expectClose(
    checks,
    "Shift drag locks the world y coordinate",
    moved.y,
    before.y,
    1
  );
  await checkpoint("01-shift-drag");

  await page.keyboard.press("ControlOrMeta+z");
  await waitFor(page, () => !window.__PUNCHPRESS_EDITOR__?.history.canUndo);
  const undone = await getNodeSnapshot(page, STRESS_IDS.selection);
  if (!undone) throw new Error("Selection target missing after undo");
  expectClose(checks, "keyboard undo restores x", undone.x, before.x, 1);
  expectClose(checks, "keyboard undo restores y", undone.y, before.y, 1);

  await disableSnapping(page);
  const beforeAltState = await getScenarioState(page);
  const sourceBefore = await getScenarioNodeInspection(
    page,
    STRESS_IDS.selection
  );
  if (!sourceBefore) {
    throw new Error("Alt drag source inspection is missing before the gesture");
  }
  await dragAndReadNode(
    page,
    STRESS_IDS.selection,
    { x: 90, y: 60 },
    { altKey: true }
  );
  const duplicatedState = await getScenarioState(page);
  const duplicateId = duplicatedState.selectedNodeId;
  const sourceAfter = await getScenarioNodeInspection(
    page,
    STRESS_IDS.selection
  );
  const duplicate = duplicateId
    ? await getScenarioNodeInspection(page, duplicateId)
    : null;
  if (!(sourceBefore && sourceAfter && duplicate)) {
    throw new Error("Alt drag did not expose source and duplicate inspections");
  }
  assertAltDuplicate(checks, {
    afterNodeIds: duplicatedState.nodes.map((node) => node.id),
    beforeNodeIds: beforeAltState.nodes.map((node) => node.id),
    duplicateContent: duplicate.content,
    duplicatePosition: duplicate.position,
    expectedDelta: {
      x: 90 / beforeAltState.zoom,
      y: 60 / beforeAltState.zoom,
    },
    selectedNodeId: duplicatedState.selectedNodeId,
    selectedNodeIds: duplicatedState.selectedNodeIds,
    sourceContentAfter: sourceAfter.content,
    sourceContentBefore: sourceBefore.content,
    sourceId: STRESS_IDS.selection,
    sourcePositionAfter: sourceAfter.position,
    sourcePositionBefore: sourceBefore.position,
  });
  await checkpoint("02-alt-drag-duplicate");
};
