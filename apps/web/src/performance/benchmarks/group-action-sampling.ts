import type { Editor } from "@punchpress/engine";
import type { PerformanceBenchmarkContext } from "../performance-benchmark-types";
import {
  type GroupActionFixture,
  type GroupActionScene,
  loadGroupActionScene,
  showWholeArtboard,
} from "./group-action-benchmark-scene";

export const GROUP_ACTION_NODE_COUNT = 4000;

export const getTargetSectionIndex = (scene: GroupActionScene) => {
  return scene.sectionIds.length > 4 ? 5 : 1;
};

export const selectWithin = (editor: Editor, nodeIds: string[]) => {
  const parentId = editor.nodes.get(nodeIds[0])?.parentId;

  editor.selection.setFocusedGroup(
    parentId && editor.nodes.isGroup(parentId) ? parentId : null
  );
  editor.selection.set(nodeIds);

  if (editor.selection.ids.join() !== nodeIds.join()) {
    throw new Error(`Unable to select ${nodeIds.join(", ")}.`);
  }
};

export const runSettled = async (
  { recordMetric, waitForFrame }: PerformanceBenchmarkContext,
  label: string,
  run: () => void
) => {
  const startedAt = performance.now();

  run();
  await waitForFrame();
  await waitForFrame();
  recordMetric(`${label}.settleMs`, performance.now() - startedAt);
};

const sceneByEditor = new WeakMap<Editor, GroupActionScene>();

export const getGroupActionScene = ({
  editor,
}: PerformanceBenchmarkContext) => {
  const scene = sceneByEditor.get(editor);

  if (!scene) {
    throw new Error("The group action scene was not set up.");
  }

  return scene;
};

export const setupGroupActionScene = async (
  { editor, options, waitForFrame, waitForFrames }: PerformanceBenchmarkContext,
  fixture: GroupActionFixture
) => {
  const scene = await loadGroupActionScene(
    editor,
    { fixture, nodeCount: options.nodeCount },
    waitForFrame
  );

  sceneByEditor.set(editor, scene);
  showWholeArtboard(editor, scene.artboardId);
  editor.selection.clear();
  await waitForFrames(4);

  return scene;
};
