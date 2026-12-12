import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { DESKTOP_INVOKE_CHANNELS } from "@punchpress/desktop-ipc";
import { app } from "electron";
import { handleDesktopInvoke } from "../typed-ipc.js";

// Cape `export_frame`: files land in Downloads unless the agent names a folder.
export const registerAgentExportHandler = () => {
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.agentWriteExport,
    async (_event, { bytes, fileName, folder }) => {
      if (folder && !path.isAbsolute(folder)) {
        throw new Error(
          `Export folder must be an absolute path, got ${folder}.`
        );
      }
      const directory = folder ?? app.getPath("downloads");
      const filePath = path.join(directory, path.basename(fileName));
      await mkdir(directory, { recursive: true });
      await writeFile(filePath, bytes);
      return filePath;
    }
  );
};
