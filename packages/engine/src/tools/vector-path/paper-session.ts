import type paper from "paper";
import paperCore from "paper/dist/paper-core.js";
import { createPaperSessionChromeController } from "./paper-session-chrome";
import { createPaperSessionSceneController } from "./paper-session-scene";
import { createVectorPaperSessionState } from "./paper-session-state";
import { createPaperSessionToolController } from "./paper-session-tool";
import type {
  VectorPaperSessionHandle,
  VectorPaperSessionOptions,
} from "./types";

const paperRuntime = paperCore as unknown as typeof paper;

export const createVectorPaperSession = ({
  canvas,
  editor,
  host,
  nodeId,
  onChange,
  onExitPathEditing,
  onHistoryCommit,
  onHistoryStart,
  syncPathSelection = true,
}: VectorPaperSessionOptions): VectorPaperSessionHandle => {
  const scope = new paperRuntime.PaperScope();
  scope.setup(canvas);

  const state = createVectorPaperSessionState(scope, host.resolveThemeTokens);
  const chrome = createPaperSessionChromeController({
    editor,
    host,
    nodeId,
    onChange,
    scope,
    state,
    syncPathSelection,
  });
  const scene = createPaperSessionSceneController({
    chrome,
    host,
    scope,
    state,
  });
  const tool = createPaperSessionToolController({
    chrome,
    editor,
    host,
    nodeId,
    onExitPathEditing,
    onHistoryCommit,
    onHistoryStart,
    scene,
    scope,
    state,
  });

  return {
    destroy: () => {
      editor.tools.pathEditing.clearPreview(nodeId);
      scene.clearScene();
      tool.destroy();
      scope.project?.remove();
    },
    render: (nextScene) => {
      if (!nextScene) {
        scene.clearScene();
        tool.resetInteractionChrome();
        return;
      }

      scene.render(nextScene);
    },
  };
};
