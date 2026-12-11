import { randomUUID } from "node:crypto";
import {
  chmod,
  mkdir,
  open,
  readdir,
  rename,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  type ConfigFileSnapshot,
  describeFsError,
  readCurrentRaw,
} from "./config-file-read.js";

const NEW_FILE_MODE = 0o600;
const OWNER_WRITE = 0o200;
const KEPT_BACKUPS = 5;

export interface ConfigBackup {
  dir: string;
  // Backups are pruned per prefix, e.g. the agent id.
  prefix: string;
}

export type ConfigWriteResult =
  | { kind: "written" }
  | { kind: "conflict" }
  | { kind: "failed"; message: string };

// Temp file in the same directory, then rename. Just before the rename the
// file is re-read; if another writer (an agent rewriting its own config)
// changed it since our read, nothing is written and the caller retries.
export const writeConfigFile = async ({
  backup,
  original,
  realPath,
  text,
}: {
  backup: ConfigBackup;
  original: ConfigFileSnapshot | null;
  realPath: string;
  text: string;
}): Promise<ConfigWriteResult> => {
  // biome-ignore lint/suspicious/noBitwiseOperators: file mode bits.
  if (original && (original.mode & OWNER_WRITE) === 0) {
    return { kind: "failed", message: `${realPath} is read-only.` };
  }

  const tempPath = `${realPath}.punchpress-${randomUUID()}.tmp`;

  try {
    await mkdir(path.dirname(realPath), { recursive: true });
    await writeSynced(
      tempPath,
      text,
      original ? original.mode % 0o1_0000 : NEW_FILE_MODE
    );

    if ((await readCurrentRaw(realPath)) !== (original?.raw ?? null)) {
      return { kind: "conflict" };
    }

    if (original) {
      await saveBackup(backup, original.raw);
    }

    await rename(tempPath, realPath);

    return { kind: "written" };
  } catch (error) {
    return { kind: "failed", message: describeFsError(error, realPath) };
  } finally {
    await unlink(tempPath).catch(() => undefined);
  }
};

const writeSynced = async (filePath: string, text: string, mode: number) => {
  const handle = await open(filePath, "wx", mode);

  try {
    await handle.writeFile(text, "utf8");
    // `open` applies the umask; the copy must keep the original's exact mode.
    await handle.chmod(mode);
    await handle.sync();
  } finally {
    await handle.close();
  }
};

// Backups live in app data, not beside the config, so dotfile repos and
// directory-scanning loaders never see them.
const saveBackup = async ({ dir, prefix }: ConfigBackup, raw: string) => {
  await mkdir(dir, { mode: 0o700, recursive: true });

  const stamp = new Date().toISOString().replaceAll(":", "-");
  const backupPath = path.join(
    dir,
    `${prefix}-${stamp}-${randomUUID().slice(0, 8)}.bak`
  );

  await writeFile(backupPath, raw, { flag: "wx", mode: NEW_FILE_MODE });
  await chmod(backupPath, NEW_FILE_MODE);

  const backups = (await readdir(dir))
    .filter((name) => name.startsWith(`${prefix}-`) && name.endsWith(".bak"))
    .sort();

  await Promise.all(
    backups
      .slice(0, Math.max(0, backups.length - KEPT_BACKUPS))
      .map((name) => unlink(path.join(dir, name)).catch(() => undefined))
  );
};
