import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  createLocalAgentSession,
  finishWorking,
  handleToolCall,
  listAgentTools,
} from "@punchpress/agent";
import type { DesktopAgentBridgeRequest } from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import { desktopImageTools } from "./desktop-image-tools";
import { renderFontPreview } from "./render-font-preview";
import { renderFramePng } from "./render-frame-png";

export const handleDesktopAgentRequest = async ({
  editor,
  getActiveEditor,
  isHome,
  request,
  signal,
}: {
  editor: Editor;
  getActiveEditor: () => Editor;
  isHome: boolean;
  request: DesktopAgentBridgeRequest;
  signal: AbortSignal;
}) => {
  if (request.kind === "config") {
    return {
      instructions: AGENT_INSTRUCTIONS,
      tools: listAgentTools(desktopImageTools()),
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
      signal,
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
  imageTools: desktopImageTools(),
  isOpen: (target) => target === getActiveEditor(),
  renderFontPreview,
  renderFrame: renderFramePng,
});
