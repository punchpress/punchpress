import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  agentToolDefinitions,
  finishAgentPresence,
  handleToolCall,
} from "@punchpress/agent";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useEditor } from "../../editor-react/use-editor";
import { renderFramePng } from "./render-frame-png";

// Renderer end of the desktop MCP server: main forwards each tool call
// here, where the live editor of the active tab answers it.
export const DesktopAgentBridge = () => {
  const editor = useEditor();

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
          finishAgentPresence(editor, request.agent);
          reply?.(requestId, { ok: true });
          return;
        }

        const value = await handleToolCall(
          createDesktopAgentHost(editor),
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

const createDesktopAgentHost = (editor): AgentHost => ({
  exportFrame: async (editor, { format, frameId, scale, to }) => {
    const frame = editor.getNode(frameId);
    const bytes =
      format === "svg"
        ? new TextEncoder().encode(
            await editor.exportSelectedArtboardSvg(frameId)
          )
        : (await renderFramePng(editor, { frameId, scale })).png;
    const location = await window.electron.agentTools.writeExport({
      bytes,
      fileName: `${frame.name || "frame"}.${format}`,
      folder: to,
    });
    return { location };
  },
  getEditor: () => editor,
  renderFrame: renderFramePng,
});
