import { useEffect, useEffectEvent } from "react";
import { useEditor } from "../editor-react/use-editor";
import { useContainer } from "./container-context";
import type { PunchPressMountHandler } from "./types";
import { useContainerEvents } from "./use-container-events";
import { useFocusManager } from "./use-focus-manager";

interface EditorBehaviorsProps {
  autoFocus: boolean;
  inputEnabled: boolean;
  onMount?: PunchPressMountHandler;
}

export const EditorBehaviors = ({
  autoFocus,
  inputEnabled,
  onMount,
}: EditorBehaviorsProps) => {
  const editor = useEditor();
  const container = useContainer();
  const handleMount = useEffectEvent((mountedEditor: typeof editor) => {
    return onMount?.(mountedEditor);
  });

  useEffect(() => {
    if (!inputEnabled) return;
    editor.mount({ container });
    const cleanup = handleMount(editor);

    return () => {
      cleanup?.();
      editor.dispose();
    };
  }, [container, editor, inputEnabled]);

  useFocusManager(editor, container, autoFocus);
  useContainerEvents(editor, container, inputEnabled);

  return null;
};
