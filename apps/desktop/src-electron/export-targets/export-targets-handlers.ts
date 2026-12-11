import { ipcMain, shell } from "electron";
import {
  EXPORT_TARGETS_DELETE_CHANNEL,
  EXPORT_TARGETS_LIST_CHANNEL,
  EXPORT_TARGETS_OPEN_URL_CHANNEL,
  EXPORT_TARGETS_RUN_CHANNEL,
  EXPORT_TARGETS_SAVE_CHANNEL,
} from "../desktop-channels.js";
import { isAllowedExternalUrl } from "../helpers/external-links.js";
import type { WorkspaceWriteFileEntry } from "../workspace-folders.js";
import { runExportTarget } from "./export-target-runner.js";
import type {
  ExportTargetInput,
  ExportTargetRunResult,
} from "./export-target-types.js";
import { createExportTargetsStore } from "./export-targets-store.js";

export interface RunExportTargetIpcPayload {
  files: WorkspaceWriteFileEntry[];
  frameCount: number;
  targetId: string;
}

export const registerExportTargetHandlers = ({
  onExportTargetsChanged,
}: {
  onExportTargetsChanged?: () => void;
} = {}) => {
  const store = createExportTargetsStore();

  ipcMain.handle(EXPORT_TARGETS_LIST_CHANNEL, async () => {
    return store.list();
  });

  ipcMain.handle(
    EXPORT_TARGETS_SAVE_CHANNEL,
    async (_event, input: ExportTargetInput) => {
      const targets = await store.save(input);
      onExportTargetsChanged?.();
      return targets;
    }
  );

  ipcMain.handle(
    EXPORT_TARGETS_DELETE_CHANNEL,
    async (_event, targetId: string) => {
      const targets = await store.remove(targetId);
      onExportTargetsChanged?.();
      return targets;
    }
  );

  ipcMain.handle(
    EXPORT_TARGETS_RUN_CHANNEL,
    async (
      _event,
      payload: RunExportTargetIpcPayload
    ): Promise<ExportTargetRunResult> => {
      const target = await store.findById(payload?.targetId);

      if (!target) {
        return {
          exitCode: 1,
          message: "Export target no longer exists.",
          ok: false,
        };
      }

      return runExportTarget({
        files: Array.isArray(payload?.files) ? payload.files : [],
        frameCount:
          typeof payload?.frameCount === "number" && payload.frameCount > 0
            ? payload.frameCount
            : 1,
        target,
      });
    }
  );

  ipcMain.handle(
    EXPORT_TARGETS_OPEN_URL_CHANNEL,
    async (_event, url: string) => {
      if (typeof url === "string" && isAllowedExternalUrl(url)) {
        await shell.openExternal(url);
        return true;
      }

      return false;
    }
  );
};
