import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  agentToolDefinitions,
  createLocalAgentSession,
  finishWorking,
  handleToolCall,
} from "@punchpress/agent";
import type { Editor } from "@punchpress/engine";
import { useRef } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useEditor } from "../../editor-react/use-editor";
import { renderFramePng } from "./render-frame-png";

// Renderer end of the desktop MCP server: main forwards each tool call
// here, where the live editor of the active tab answers it.
export const DesktopAgentBridge = () => {
  const editor = useEditor();
  const activeEditor = useRef(editor);
  activeEditor.current = editor;

  useElectronIpcEvent(
    window.electron?.agentTools?.onRequest,
    async (requestId, request) => {
      const reply = window.electron?.agentTools?.reply;

      try {
        if (request.kind === "config") {
          reply?.(requestId, {
            ok: true,
            value: {
              instructions: AGENT_INSTRUCTIONS,
              tools: agentToolDefinitions,
            },
          });
          return;
        }

        if (request.kind === "session-closed") {
          finishWorking(createLocalAgentSession(editor, request.agent));
          reply?.(requestId, { ok: true });
          return;
        }

        const value = await handleToolCall(
          createDesktopAgentHost(editor, () => activeEditor.current),
          request.agent,
          {
            args: request.args,
            name: request.name,
          }
        );
        reply?.(requestId, { ok: true, value });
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

const createDesktopAgentHost = (
  editor: Editor,
  getActiveEditor: () => Editor
): AgentHost => ({
  exportFrame: async (editor, { format, frameId, scale, to }) => {
    const agentTools = window.electron?.agentTools;
    if (!agentTools) {
      throw new Error("Desktop agent tools are unavailable.");
    }
    const frame = editor.getNode(frameId);
    let bytes: Uint8Array;
    if (format === "svg") {
      const svg = await editor.exportSelectedArtboardSvg(frameId);
      if (!svg) {
        throw new Error(`Could not export frame ${frameId}.`);
      }
      bytes = new TextEncoder().encode(svg);
    } else {
      bytes = (await renderFramePng(editor, { frameId, scale })).png;
    }
    const location = await agentTools.writeExport({
      bytes,
      fileName: `${(frame.name || "frame").replace(/[/\\:]/g, "-")}.${format}`,
      folder: to,
    });
    return { location };
  },
  getSession: (agent) => createLocalAgentSession(editor, agent),
  isOpen: (target) => target === getActiveEditor(),
  renderFrame: renderFramePng,
});
