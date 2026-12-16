import { openAsBlob } from "node:fs";
import { lstat, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { readDesignPreview } from "@punchpress/desktop-ipc/design-preview";

interface CachedRecentPreview {
  mtimeMs: number;
  preview: ArrayBuffer | null;
  size: number;
}

const MAX_RECENT_PREVIEW_CACHE = 64;
const recentPreviewCache = new Map<string, CachedRecentPreview>();

const getCachedRecentPreview = (
  target: string,
  mtimeMs: number,
  size: number
) => {
  const cached = recentPreviewCache.get(target);
  if (!cached || cached.mtimeMs !== mtimeMs || cached.size !== size) {
    return undefined;
  }

  recentPreviewCache.delete(target);
  recentPreviewCache.set(target, cached);
  return cached.preview;
};

const setCachedRecentPreview = (
  target: string,
  mtimeMs: number,
  size: number,
  preview: ArrayBuffer | null
) => {
  recentPreviewCache.delete(target);
  recentPreviewCache.set(target, { mtimeMs, preview, size });

  while (recentPreviewCache.size > MAX_RECENT_PREVIEW_CACHE) {
    const oldestKey = recentPreviewCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    recentPreviewCache.delete(oldestKey);
  }
};

export const readCachedRecentPreviewFile = async (filePath: string) => {
  try {
    let target = filePath;
    if ((await lstat(target)).isDirectory()) {
      const entries = await readdir(target, { withFileTypes: true });
      const first = entries.find(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".svg")
      );
      if (!first) return null;
      target = path.join(target, first.name);
    }

    const info = await lstat(target);
    const cached = getCachedRecentPreview(target, info.mtimeMs, info.size);
    if (cached !== undefined) {
      return cached;
    }

    if (info.isFile() && target.toLowerCase().endsWith(".design")) {
      const preview = await readDesignPreview(await openAsBlob(target));
      setCachedRecentPreview(target, info.mtimeMs, info.size, preview);
      return preview;
    }

    if (
      !info.isFile() ||
      !target.toLowerCase().endsWith(".svg") ||
      info.size > 32 * 1024 * 1024
    ) {
      return null;
    }

    const data = await readFile(target);
    const preview = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBuffer;
    setCachedRecentPreview(target, info.mtimeMs, info.size, preview);
    return preview;
  } catch {
    return null;
  }
};
