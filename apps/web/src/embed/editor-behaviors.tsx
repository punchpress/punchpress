import { useEffect, useEffectEvent } from "react";
import { useEditor } from "../editor-react/use-editor";
import { useEditorClipboardEvents } from "../editor-react/use-editor-clipboard-events";
import { useContainer } from "./container-context";
import type { PunchPressMountHandler } from "./types";
import { useContainerEvents } from "./use-container-events";
import { useFocusManager } from "./use-focus-manager";

interface EditorBehaviorsProps {
  autoFocus: boolean;
  onMount?: PunchPressMountHandler;
}

// Mounts the editor into its container and binds its input listeners. A
// switched `editor` unmounts the previous one first, so host-owned editors
// (Electron tabs) can be swapped in and out.
export const EditorBehaviors = ({
  autoFocus,
  onMount,
}: EditorBehaviorsProps) => {
  const editor = useEditor();
  const container = useContainer();
  const handleMount = useEffectEvent((mountedEditor: typeof editor) => {
    return onMount?.(mountedEditor);
  });

  useEffect(() => {
    editor.mount({ container });
    const cleanup = handleMount(editor);

    return () => {
      cleanup?.();
      editor.blur();
      editor.dispose();
    };
  }, [container, editor]);

  useFocusManager(editor, container, autoFocus);
  useContainerEvents(editor, container);
  useEditorClipboardEvents(editor);

  return null;
};
