import os from "node:os";
import path from "node:path";
import {
  DESKTOP_INVOKE_CHANNELS,
  type DesktopAgentEditResult,
} from "@punchpress/desktop-ipc";
import { app } from "electron";
import { handleDesktopInvoke } from "../typed-ipc.js";
import { type EditAction, editAgentConfig } from "./agent-config-edit.js";
import { getAgentSetupSnapshot } from "./agent-setup-snapshot.js";
import { isAgentId } from "./agent-targets.js";

export const registerAgentSetupHandlers = ({
  getUrl,
  listClients,
}: {
  getUrl: () => string;
  listClients: () => string[];
}) => {
  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.agentsGetStatus, () =>
    getAgentSetupSnapshot({
      clients: listClients(),
      home: os.homedir(),
      url: getUrl(),
    })
  );

  const handleEdit = (action: EditAction) => {
    return async (
      _event: unknown,
      agentId: unknown
    ): Promise<DesktopAgentEditResult> => {
      if (!isAgentId(agentId)) {
        return { message: `Unknown agent ${String(agentId)}.`, ok: false };
      }

      try {
        return await editAgentConfig({
          action,
          agentId,
          backupDir: path.join(app.getPath("userData"), "agent-config-backups"),
          home: os.homedir(),
          url: getUrl(),
        });
      } catch (error) {
        return {
          message: error instanceof Error ? error.message : String(error),
          ok: false,
        };
      }
    };
  };

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.agentsAdd, handleEdit("add"));
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.agentsRemove,
    handleEdit("remove")
  );
};
