import {
  DESKTOP_INVOKE_CHANNELS,
  type DesktopExportTargetRunPayload,
  type DesktopExportTargetRunResult,
} from "@punchpress/desktop-ipc";
import { dialog, shell } from "electron";
import { isAllowedExternalUrl } from "../helpers/external-links.js";
import { handleDesktopInvoke } from "../typed-ipc.js";
import { runExportTarget } from "./export-target-runner.js";
import { createExportTargetsStore } from "./export-targets-store.js";

export type RunExportTargetIpcPayload = DesktopExportTargetRunPayload;

export const registerExportTargetHandlers = ({
  onExportTargetsChanged,
}: {
  onExportTargetsChanged?: () => void;
} = {}) => {
  const store = createExportTargetsStore();
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsChooseFolder,
    async () => {
      const choice = await dialog.showOpenDialog({
        properties: ["openDirectory", "createDirectory"],
      });
      return choice.canceled ? null : (choice.filePaths[0] ?? null);
    }
  );
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsReveal,
    async (_event, id) => {
      const target = await store.findById(id);
      return Boolean(
        target?.folder && (await shell.openPath(target.folder)) === ""
      );
    }
  );

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.exportTargetsList, async () => {
    return store.list();
  });

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsSave,
    async (_event, input) => {
      const targets = await store.save(input);
      onExportTargetsChanged?.();
      return targets;
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsDelete,
    async (_event, targetId) => {
      const targets = await store.remove(targetId);
      onExportTargetsChanged?.();
      return targets;
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsRun,
    async (_event, payload): Promise<DesktopExportTargetRunResult> => {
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

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.exportTargetsOpenUrl,
    async (_event, url) => {
      if (typeof url === "string" && isAllowedExternalUrl(url)) {
        await shell.openExternal(url);
        return true;
      }

      return false;
    }
  );
};
