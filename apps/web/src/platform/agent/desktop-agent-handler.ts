import {
  AGENT_INSTRUCTIONS,
  type AgentHost,
  createLocalAgentSession,
  handleToolCall,
  listAgentTools,
} from "@punchpress/agent";
import type { DesktopAgentBridgeRequest } from "@punchpress/desktop-ipc";
import {
  type AgentWorkspace,
  createDesktopAgentDocuments,
  getAgentEditor,
  isAgentEditorOpen,
  leaveDocuments,
} from "./desktop-agent-documents";
import { desktopAgentFiles } from "./desktop-agent-files";
import { desktopImageTools } from "./desktop-image-tools";
import { renderFontPreview } from "./render-font-preview";
import { renderFramePng } from "./render-frame-png";

export const handleDesktopAgentRequest = async ({
  getWorkspace,
  request,
  signal,
}: {
  getWorkspace: () => AgentWorkspace;
  request: DesktopAgentBridgeRequest;
  signal: AbortSignal;
}) => {
  if (request.kind === "session-closed") {
    leaveDocuments(getWorkspace(), request.agent);
    return undefined;
  }

  if (request.kind === "config") {
    return {
      instructions: AGENT_INSTRUCTIONS,
      tools: listAgentTools({
        documents: createDesktopAgentDocuments(getWorkspace),
        imageTools: desktopImageTools(),
      }),
    };
  }

  return await handleToolCall(
    createDesktopAgentHost(getWorkspace, request.agent.id),
    request.agent,
    {
      args: request.args,
      name: request.name,
      signal,
    }
  );
};

const createDesktopAgentHost = (
  getWorkspace: () => AgentWorkspace,
  agentId: string
): AgentHost => ({
  documents: createDesktopAgentDocuments(getWorkspace),
  exportFrame: async (targetEditor, { format, frameId, scale, to }) => {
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
    const location = await desktopAgentFiles.writeExport({
      bytes,
      fileName: `${(frameName || "frame").replace(/[/\\:]/g, "-")}.${format}`,
      folder: to,
    });
    return { location };
  },
  getSession: (agent) =>
    createLocalAgentSession(getAgentEditor(getWorkspace(), agent.id), agent),
  imageTools: desktopImageTools(),
  isOpen: (editor) => isAgentEditorOpen(getWorkspace(), agentId, editor),
  readImageFile: desktopAgentFiles.readImage,
  renderFontPreview,
  renderFrame: renderFramePng,
});
