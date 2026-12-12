import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  DesktopExportTarget,
  DesktopExportTargetInput,
} from "@punchpress/desktop-ipc";
import { app } from "electron";

const EXPORT_TARGETS_FILE_NAME = "export-targets.json";

const getDefaultStoragePath = () => {
  return path.join(app.getPath("userData"), EXPORT_TARGETS_FILE_NAME);
};

const isExportTargetRecord = (value: unknown): value is DesktopExportTarget => {
  if (!(value && typeof value === "object")) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === "string" &&
    candidate.name.trim().length > 0 &&
    typeof candidate.command === "string" &&
    candidate.command.trim().length > 0 &&
    typeof candidate.includePng === "boolean" &&
    typeof candidate.includeSvg === "boolean"
  );
};

const normalizeStoredTargets = (value: unknown): DesktopExportTarget[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  const targets: DesktopExportTarget[] = [];
  const seenIds = new Set<string>();

  for (const entry of value) {
    if (!isExportTargetRecord(entry)) {
      continue;
    }

    const id = entry.id.trim();
    if (seenIds.has(id)) {
      continue;
    }
    seenIds.add(id);

    targets.push({
      command: entry.command.trim(),
      id,
      includePng: entry.includePng,
      includeSvg: entry.includeSvg,
      name: entry.name.trim(),
    });
  }

  return targets;
};

const normalizeTargetInput = (
  input: DesktopExportTargetInput
): DesktopExportTarget => {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const command =
    typeof input?.command === "string" ? input.command.trim() : "";
  const includePng = input?.includePng ?? true;
  const includeSvg = input?.includeSvg ?? true;

  if (name.length === 0) {
    throw new Error("Export target name is required.");
  }

  if (command.length === 0) {
    throw new Error("Export target command is required.");
  }

  if (!(includePng || includeSvg)) {
    throw new Error("Select at least one output format (PNG or SVG).");
  }

  const id =
    typeof input.id === "string" && input.id.trim().length > 0
      ? input.id.trim()
      : crypto.randomUUID();

  return {
    command,
    id,
    includePng: Boolean(includePng),
    includeSvg: Boolean(includeSvg),
    name,
  };
};

export const createExportTargetsStore = (
  getStoragePath: () => string = getDefaultStoragePath
) => {
  const list = async (): Promise<DesktopExportTarget[]> => {
    try {
      const raw = await readFile(getStoragePath(), "utf8");
      return normalizeStoredTargets(JSON.parse(raw));
    } catch (error) {
      const systemError = error as NodeJS.ErrnoException;
      if (systemError.code === "ENOENT") {
        return [];
      }
      return [];
    }
  };

  const writeAll = async (targets: DesktopExportTarget[]) => {
    const storagePath = getStoragePath();
    await mkdir(path.dirname(storagePath), { recursive: true });
    await writeFile(
      storagePath,
      `${JSON.stringify(targets, null, 2)}\n`,
      "utf8"
    );
    return targets;
  };

  const save = async (
    input: DesktopExportTargetInput
  ): Promise<DesktopExportTarget[]> => {
    const normalized = normalizeTargetInput(input);
    const current = await list();
    const existingIndex = current.findIndex(
      (target) => target.id === normalized.id
    );

    const next =
      existingIndex >= 0
        ? current.map((target, index) =>
            index === existingIndex ? normalized : target
          )
        : [...current, normalized];

    return writeAll(next);
  };

  const remove = async (targetId: string): Promise<DesktopExportTarget[]> => {
    const current = await list();
    const next = current.filter((target) => target.id !== targetId);
    return writeAll(next);
  };

  const findById = async (
    targetId: string
  ): Promise<DesktopExportTarget | null> => {
    const current = await list();
    return current.find((target) => target.id === targetId) ?? null;
  };

  return {
    findById,
    list,
    remove,
    save,
  };
};
