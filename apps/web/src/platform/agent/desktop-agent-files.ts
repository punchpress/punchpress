import type { DesktopAgentFilesBridge } from "@punchpress/desktop-ipc";

const REMOTE_ERROR_PREFIX = /^Error invoking remote method '[^']*': \w*Error: /;

const call = async <Result>(
  run: (tools: DesktopAgentFilesBridge) => Promise<Result>
) => {
  const agentTools = window.electron?.agentTools;
  if (!agentTools) {
    throw new Error("Desktop agent tools are unavailable.");
  }
  try {
    return await run(agentTools);
  } catch (error) {
    throw new Error(
      (error instanceof Error ? error.message : String(error)).replace(
        REMOTE_ERROR_PREFIX,
        ""
      )
    );
  }
};

export const desktopAgentFiles: DesktopAgentFilesBridge = {
  openDocument: (payload) => call((tools) => tools.openDocument(payload)),
  readImage: (path) => call((tools) => tools.readImage(path)),
  writeExport: (payload) => call((tools) => tools.writeExport(payload)),
};
