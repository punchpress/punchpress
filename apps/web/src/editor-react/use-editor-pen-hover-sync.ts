import type { Editor } from "@punchpress/engine";
import { useEffect, useEffectEvent } from "react";

export interface EditorPenHoverModeState {
  activeTool: string;
  penDirectSelectionMode: boolean;
  penPointTypeToggleModifierPressed: boolean;
  spacePressed: boolean;
}

interface EditorPenHoverSyncOptions extends EditorPenHoverModeState {
  editor: Editor;
  onModeSync: (state: EditorPenHoverModeState) => void;
  onViewportPresentation: () => void;
}

export const useEditorPenHoverSync = ({
  activeTool,
  editor,
  onModeSync,
  onViewportPresentation,
  penDirectSelectionMode,
  penPointTypeToggleModifierPressed,
  spacePressed,
}: EditorPenHoverSyncOptions) => {
  const handleModeSync = useEffectEvent(onModeSync);
  const handleViewportPresentation = useEffectEvent(onViewportPresentation);

  useEffect(() => {
    handleModeSync({
      activeTool,
      penDirectSelectionMode,
      penPointTypeToggleModifierPressed,
      spacePressed,
    });
  }, [
    activeTool,
    penDirectSelectionMode,
    penPointTypeToggleModifierPressed,
    spacePressed,
  ]);

  useEffect(() => {
    if (activeTool !== "pen" || penDirectSelectionMode || spacePressed) {
      return;
    }

    return editor.viewport.subscribePresentation(() => {
      handleViewportPresentation();
    });
  }, [activeTool, editor, penDirectSelectionMode, spacePressed]);
};
