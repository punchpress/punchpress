import type { ShadowRecoverySnapshot } from "@punchpress/engine";
import { get, set } from "idb-keyval";

const SHADOW_INDEX_KEY = "punchpress:shadow-recovery-index";
const SHADOW_ENTRY_PREFIX = "punchpress:shadow-recovery:";
const MAX_SHADOW_ENTRIES = 50;

interface ShadowIndexEntry {
  key: string;
  savedAt: string;
}

const isSupported = () => {
  return typeof window !== "undefined" && "indexedDB" in window;
};

export const getShadowRecoveryKey = (
  fileHandle: FileSystemFileHandle | FileSystemDirectoryHandle | string | null,
  fileName?: string | null
): string | null => {
  if (typeof fileHandle === "string" && fileHandle.trim().length > 0) {
    return `path:${fileHandle.trim()}`;
  }

  if (fileHandle && typeof fileHandle === "object" && "name" in fileHandle) {
    const name = fileHandle.name?.trim();
    if (name) {
      return `handle:${name.toLowerCase()}`;
    }
  }

  const normalizedName = fileName?.trim();
  return normalizedName ? `name:${normalizedName.toLowerCase()}` : null;
};

export const saveShadowRecovery = async (
  key: string | null,
  recovery: ShadowRecoverySnapshot
): Promise<void> => {
  if (!(key && isSupported())) {
    return;
  }

  try {
    await set(`${SHADOW_ENTRY_PREFIX}${key}`, recovery);
    const current = (await get<ShadowIndexEntry[]>(SHADOW_INDEX_KEY)) ?? [];
    const next = [
      { key, savedAt: recovery.savedAt },
      ...current.filter((entry) => entry.key !== key),
    ].slice(0, MAX_SHADOW_ENTRIES);
    await set(SHADOW_INDEX_KEY, next);
  } catch {
    // Shadow recovery storage is best-effort and must never block save.
  }
};

export const getShadowRecovery = async (
  key: string | null
): Promise<ShadowRecoverySnapshot | null> => {
  if (!(key && isSupported())) {
    return null;
  }

  try {
    const stored = await get<ShadowRecoverySnapshot>(
      `${SHADOW_ENTRY_PREFIX}${key}`
    );
    return stored && stored.version === 1 && stored.snapshot ? stored : null;
  } catch {
    return null;
  }
};
