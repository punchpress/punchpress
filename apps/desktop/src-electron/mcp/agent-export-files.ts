import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, ipcMain } from "electron";

// Cape `export_frame`: files land in Downloads unless the agent names a folder.
export const registerAgentExportHandler = () => {
  ipcMain.handle(
    "agent:write-export",
    async (_event, { bytes, fileName, folder }: { bytes: Uint8Array; fileName: string; folder?: string }) => {
      const directory = folder && path.isAbsolute(folder) ? folder : app.getPath("downloads");
      const filePath = path.join(directory, path.basename(fileName));
      await mkdir(directory, { recursive: true });
      await writeFile(filePath, bytes);
      return filePath;
    }
  );
};
