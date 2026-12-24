import { execFile } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const PACKAGED_FOLDER_ICON = "icon.png";

const SET_FOLDER_ICON_JXA = `
ObjC.import("AppKit");
function run(argv) {
  var iconPath = argv[0];
  var targetPath = argv[1];
  var image = $.NSImage.alloc.initWithContentsOfFile(iconPath);
  if (!image || image.isNil()) {
    return "no-image";
  }
  var ok = $.NSWorkspace.sharedWorkspace.setIconForFileOptions(image, targetPath, 0);
  return ok ? "ok" : "failed";
}
`;

const resolveDefaultIconPath = async (): Promise<string | null> => {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(currentDir, "../../build_resources/icon.png"),
    path.resolve(currentDir, "../../icons/app.png"),
    path.resolve(process.resourcesPath ?? "", PACKAGED_FOLDER_ICON),
  ];

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }

  return null;
};

export const stampPunchPressFolderIcon = async (
  folderPath: string,
  iconPath?: string | null
): Promise<boolean> => {
  if (process.platform !== "darwin") {
    return false;
  }

  try {
    const resolvedIcon = iconPath ?? (await resolveDefaultIconPath());

    if (!resolvedIcon) {
      return false;
    }

    const { stdout } = await execFileAsync(
      "osascript",
      ["-l", "JavaScript", "-e", SET_FOLDER_ICON_JXA, resolvedIcon, folderPath],
      { timeout: 3000 }
    );

    return stdout.trim() === "ok";
  } catch {
    return false;
  }
};
