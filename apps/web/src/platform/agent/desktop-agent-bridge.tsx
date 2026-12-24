import { useRef } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useEditor } from "../../editor-react/use-editor";
import { loadDesktopAgentHandler } from "../idle-prefetch";

export const DesktopAgentBridge = ({ isHome }: { isHome: boolean }) => {
  const editor = useEditor();
  const activeEditor = useRef(editor);
  activeEditor.current = editor;
  const calls = useRef(new Map<string, AbortController>());

  useElectronIpcEvent(window.electron?.agentTools?.onCancel, (requestId) => {
    calls.current.get(requestId)?.abort();
  });

  useElectronIpcEvent(
    window.electron?.agentTools?.onRequest,
    async (requestId, request) => {
      const reply = window.electron?.agentTools?.reply;
      const controller = new AbortController();
      calls.current.set(requestId, controller);

      try {
        const { handleDesktopAgentRequest } = await loadDesktopAgentHandler();
        const value = await handleDesktopAgentRequest({
          editor,
          getActiveEditor: () => activeEditor.current,
          isHome,
          request,
          signal: controller.signal,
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
      } finally {
        calls.current.delete(requestId);
      }
    }
  );

  return null;
};
