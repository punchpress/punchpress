import { useRef } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useEditor } from "../../editor-react/use-editor";
import { loadDesktopAgentHandler } from "../idle-prefetch";

export const DesktopAgentBridge = ({ isHome }: { isHome: boolean }) => {
  const editor = useEditor();
  const activeEditor = useRef(editor);
  activeEditor.current = editor;

  useElectronIpcEvent(
    window.electron?.agentTools?.onRequest,
    async (requestId, request) => {
      const reply = window.electron?.agentTools?.reply;

      try {
        const { handleDesktopAgentRequest } = await loadDesktopAgentHandler();
        const value = await handleDesktopAgentRequest({
          editor,
          getActiveEditor: () => activeEditor.current,
          isHome,
          request,
        });
        reply?.(
          requestId,
          value === undefined ? { ok: true } : { ok: true, value }
        );
      } catch (error) {
        reply?.(requestId, {
          error: error instanceof Error ? error.message : String(error),
          ok: false,
        });
      }
    }
  );

  return null;
};
