import os from "node:os";
import path from "node:path";
import { app, ipcMain } from "electron";
import {
  AGENTS_ADD_CHANNEL,
  AGENTS_GET_STATUS_CHANNEL,
  AGENTS_REMOVE_CHANNEL,
} from "../desktop-channels.js";
import { type EditAction, editAgentConfig } from "./agent-config-edit.js";
import { getAgentSetupSnapshot } from "./agent-setup-snapshot.js";
import type { AgentEditResult } from "./agent-setup-types.js";
import { isAgentId } from "./agent-targets.js";

export const registerAgentSetupHandlers = ({
  getUrl,
  listClients,
}: {
  getUrl: () => string;
  listClients: () => string[];
}) => {
  ipcMain.handle(AGENTS_GET_STATUS_CHANNEL, () =>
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
    ): Promise<AgentEditResult> => {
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

  ipcMain.handle(AGENTS_ADD_CHANNEL, handleEdit("add"));
  ipcMain.handle(AGENTS_REMOVE_CHANNEL, handleEdit("remove"));
};
