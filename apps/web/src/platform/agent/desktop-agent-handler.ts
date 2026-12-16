import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  agentToolDefinitions,
  createLocalAgentSession,
  finishWorking,
  handleToolCall,
} from "@punchpress/agent";
import type { DesktopAgentBridgeRequest } from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import { renderFontPreview } from "./render-font-preview";
import { renderFramePng } from "./render-frame-png";

export const handleDesktopAgentRequest = async ({
  editor,
  getActiveEditor,
  isHome,
  request,
}: {
  editor: Editor;
  getActiveEditor: () => Editor;
  isHome: boolean;
  request: DesktopAgentBridgeRequest;
}) => {
  if (request.kind === "config") {
    return {
      instructions: AGENT_INSTRUCTIONS,
      tools: agentToolDefinitions,
    };
  }

  if (request.kind === "session-closed") {
    finishWorking(createLocalAgentSession(editor, request.agent));
    return undefined;
  }

  if (isHome) {
    throw new Error("Open a document or Scratchpad before using design tools.");
  }

  return await handleToolCall(
    createDesktopAgentHost(editor, getActiveEditor),
    request.agent,
    {
      args: request.args,
      name: request.name,
    }
  );
};

const createDesktopAgentHost = (
  editor: Editor,
  getActiveEditor: () => Editor
): AgentHost => ({
  exportFrame: async (targetEditor, { format, frameId, scale, to }) => {
    const agentTools = window.electron?.agentTools;
    if (!agentTools) {
      throw new Error("Desktop agent tools are unavailable.");
    }
    const frame = targetEditor.nodes.get(frameId);
    let bytes: Uint8Array;
    if (format === "svg") {
      const svg =
        await targetEditor.document.exportSelectedArtboardSvg(frameId);
      if (!svg) {
        throw new Error(`Could not export frame ${frameId}.`);
      }
      bytes = new TextEncoder().encode(svg);
    } else {
      bytes = (await renderFramePng(targetEditor, { frameId, scale })).png;
    }
    const frameName = frame && "name" in frame ? frame.name : undefined;
    const location = await agentTools.writeExport({
      bytes,
      fileName: `${(frameName || "frame").replace(/[/\\:]/g, "-")}.${format}`,
      folder: to,
    });
    return { location };
  },
  getSession: (agent) => createLocalAgentSession(editor, agent),
  isOpen: (target) => target === getActiveEditor(),
  renderFontPreview,
  renderFrame: renderFramePng,
});
