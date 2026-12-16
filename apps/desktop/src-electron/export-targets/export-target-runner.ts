import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  DesktopExportTarget,
  DesktopExportTargetRunResult,
  DesktopWorkspaceWriteFileEntry,
} from "@punchpress/desktop-ipc";
import { isAllowedExternalUrl } from "../helpers/external-links.js";
import { buildExportCommandInvocation } from "./command-parser.js";

const DEFAULT_COMMAND_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_BUFFER_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGE_LENGTH = 240;

const resolveSafeBundleChildPath = (
  bundleRoot: string,
  relativePath: string
) => {
  const resolvedRoot = path.resolve(bundleRoot);
  const resolvedTarget = path.resolve(resolvedRoot, relativePath);

  if (
    resolvedTarget === resolvedRoot ||
    !resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)
  ) {
    throw new Error(`Invalid export bundle file path: ${relativePath}`);
  }

  return resolvedTarget;
};

export const writeExportBundleDirectory = async (
  files: readonly DesktopWorkspaceWriteFileEntry[],
  tempBaseDir = os.tmpdir()
): Promise<string> => {
  const bundleDir = await mkdtemp(path.join(tempBaseDir, "punchpress-export-"));

  try {
    for (const file of files) {
      const targetPath = resolveSafeBundleChildPath(
        bundleDir,
        file.relativePath
      );
      await mkdir(path.dirname(targetPath), { recursive: true });

      if (file.text !== undefined) {
        await writeFile(targetPath, file.text, "utf8");
      } else if (file.bytes !== undefined) {
        const buffer =
          file.bytes instanceof Uint8Array
            ? Buffer.from(
                file.bytes.buffer,
                file.bytes.byteOffset,
                file.bytes.byteLength
              )
            : Buffer.from(file.bytes);
        await writeFile(targetPath, buffer);
      }
    }

    return bundleDir;
  } catch (error) {
    await rm(bundleDir, { force: true, recursive: true }).catch(
      () => undefined
    );
    throw error;
  }
};

export const formatDefaultSuccessMessage = (
  targetName: string,
  frameCount: number
) => {
  const noun = frameCount === 1 ? "frame" : "frames";
  return `Sent ${frameCount} ${noun} to ${targetName}`;
};

const truncateMessage = (value: string) => {
  const singleLine = value.trim().replace(/\s+/g, " ");
  if (singleLine.length <= MAX_MESSAGE_LENGTH) {
    return singleLine;
  }

  return `${singleLine.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
};

export const parseExportCommandStdout = (
  stdout: string,
  targetName: string,
  frameCount: number
): { message: string; url?: string } => {
  const trimmed = stdout.trim();
  const fallbackMessage = formatDefaultSuccessMessage(targetName, frameCount);

  if (trimmed.length === 0) {
    return { message: fallbackMessage };
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      const message =
        typeof record.message === "string" && record.message.trim().length > 0
          ? truncateMessage(record.message)
          : fallbackMessage;
      const url =
        typeof record.url === "string" && isAllowedExternalUrl(record.url)
          ? record.url
          : undefined;

      return url ? { message, url } : { message };
    }
  } catch {
    return { message: truncateMessage(trimmed) };
  }

  return { message: truncateMessage(trimmed) };
};

interface ExecFileOutcome {
  errorMessage?: string;
  exitCode: number;
  stderr: string;
  stdout: string;
}

const execExportCommand = (
  executable: string,
  args: string[],
  timeoutMs: number
): Promise<ExecFileOutcome> => {
  return new Promise((resolve) => {
    execFile(
      executable,
      args,
      {
        env:
          process.platform === "darwin"
            ? {
                ...process.env,
                PATH: [
                  process.env.PATH,
                  path.join(os.homedir(), ".local", "bin"),
                  "/opt/homebrew/bin",
                  "/usr/local/bin",
                ]
                  .filter(Boolean)
                  .join(path.delimiter),
              }
            : process.env,
        maxBuffer: MAX_OUTPUT_BUFFER_BYTES,
        timeout: timeoutMs,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({
            exitCode: 0,
            stderr: String(stderr ?? ""),
            stdout: String(stdout ?? ""),
          });
          return;
        }

        const execError = error as NodeJS.ErrnoException & {
          code?: number | string;
          killed?: boolean;
          signal?: string;
        };
        const numericCode =
          typeof execError.code === "number" ? execError.code : 1;

        resolve({
          errorMessage:
            execError.killed && execError.signal
              ? `Command timed out (${execError.signal}).`
              : execError.message,
          exitCode: numericCode,
          stderr: String(stderr ?? ""),
          stdout: String(stdout ?? ""),
        });
      }
    );
  });
};

export interface RunExportTargetOptions {
  files: readonly DesktopWorkspaceWriteFileEntry[];
  frameCount: number;
  target: DesktopExportTarget;
  tempBaseDir?: string;
  timeoutMs?: number;
}

export const runExportTarget = async ({
  files,
  frameCount,
  target,
  tempBaseDir,
  timeoutMs = DEFAULT_COMMAND_TIMEOUT_MS + Math.max(0, frameCount - 1) * 15_000,
}: RunExportTargetOptions): Promise<DesktopExportTargetRunResult> => {
  let bundleDir: string | null = null;

  try {
    if (target.folder) {
      for (const file of files) {
        if (
          !file.relativePath ||
          file.relativePath !== path.basename(file.relativePath) ||
          /[\\/:]/.test(file.relativePath) ||
          !/\.(design|jpg|png|svg)$/i.test(file.relativePath)
        )
          throw new Error("Invalid destination filename.");
        const { name, ext } = path.parse(file.relativePath);
        for (let number = 1; ; number++) {
          const filename =
            number === 1 ? file.relativePath : name + " (" + number + ")" + ext;
          try {
            await writeFile(
              resolveSafeBundleChildPath(target.folder, filename),
              file.text ?? new Uint8Array(file.bytes!),
              { flag: "wx" }
            );
            break;
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          }
        }
      }
      return {
        ok: true,
        exitCode: 0,
        message: formatDefaultSuccessMessage(target.name, frameCount),
      };
    }
    bundleDir = await writeExportBundleDirectory(files, tempBaseDir);
    const { args, executable } = buildExportCommandInvocation(
      target.command,
      bundleDir
    );
    const outcome = await execExportCommand(executable, args, timeoutMs);

    if (outcome.exitCode === 0) {
      const parsed = parseExportCommandStdout(
        outcome.stdout,
        target.name,
        frameCount
      );
      return {
        exitCode: 0,
        message: parsed.message,
        ok: true,
        ...(parsed.url ? { url: parsed.url } : {}),
      };
    }

    const detail =
      outcome.stderr.trim() ||
      outcome.stdout.trim() ||
      outcome.errorMessage ||
      `Command exited with code ${outcome.exitCode}.`;

    return {
      exitCode: outcome.exitCode,
      message: `${target.name} failed: ${truncateMessage(detail)}`,
      ok: false,
    };
  } catch (error) {
    return {
      exitCode: 1,
      message: `${target.name} failed: ${
        error instanceof Error ? error.message : "Unknown export error."
      }`,
      ok: false,
    };
  } finally {
    if (bundleDir) {
      await rm(bundleDir, { force: true, recursive: true }).catch(
        () => undefined
      );
    }
  }
};
