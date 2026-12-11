import { lstat, readFile, realpath, stat } from "node:fs/promises";

export interface ConfigFileSnapshot {
  mode: number;
  raw: string;
}

// `original` is null when the file does not exist yet.
export type ConfigFileRead =
  | { kind: "read"; original: ConfigFileSnapshot | null; realPath: string }
  | { kind: "unreadable"; message: string };

const BOM = "﻿";

// Writes go to the symlink's target so dotfile links survive. A dangling or
// looping link is refused: replacing it would destroy the link.
export const readConfigFile = async (
  filePath: string
): Promise<ConfigFileRead> => {
  try {
    const link = await lstatOrNull(filePath);

    if (!link) {
      return { kind: "read", original: null, realPath: filePath };
    }

    const realPath = link.isSymbolicLink()
      ? await realpath(filePath)
      : filePath;
    const [raw, info] = await Promise.all([
      readFile(realPath, "utf8"),
      stat(realPath),
    ]);

    return { kind: "read", original: { mode: info.mode, raw }, realPath };
  } catch (error) {
    return { kind: "unreadable", message: describeFsError(error, filePath) };
  }
};

export const readCurrentRaw = async (filePath: string) => {
  try {
    return await readFile(filePath, "utf8");
  } catch (error) {
    if (errorCode(error) === "ENOENT") {
      return null;
    }
    throw error;
  }
};

export const splitBom = (raw: string) => {
  return raw.startsWith(BOM)
    ? { bom: BOM, text: raw.slice(BOM.length) }
    : { bom: "", text: raw };
};

export const describeFsError = (error: unknown, filePath: string) => {
  switch (errorCode(error)) {
    case "ENOENT":
      return `${filePath} is a symlink to a missing file.`;
    case "ELOOP":
      return `${filePath} is a symlink loop.`;
    case "EACCES":
    case "EPERM":
      return `No permission to access ${filePath}.`;
    case "EROFS":
      return `${filePath} is on a read-only file system.`;
    default:
      return error instanceof Error ? error.message : String(error);
  }
};

const lstatOrNull = async (filePath: string) => {
  try {
    return await lstat(filePath);
  } catch (error) {
    if (errorCode(error) === "ENOENT") {
      return null;
    }
    throw error;
  }
};

const errorCode = (error: unknown) => {
  return error instanceof Error && "code" in error ? error.code : undefined;
};
