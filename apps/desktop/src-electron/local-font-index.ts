import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import opentype from "opentype.js";
import { readSfntFontMetadata } from "./sfnt-name-table.js";

const FONT_EXTENSIONS = new Set([".otf", ".ttf"]);
const FONT_INDEX_CACHE_VERSION = 1;
const FONT_SCAN_CONCURRENCY = 16;

export interface IndexedFont {
  family: string;
  filePath: string;
  fullName: string;
  id: string;
  postscriptName: string;
  style: string;
}

interface CachedFontFileEntry {
  font: IndexedFont | null;
  mtimeMs: number;
  size: number;
}

interface FontIndexCacheFile {
  entries: Record<string, CachedFontFileEntry>;
  version: number;
}

const createFontId = (value: { postscriptName: string }) => {
  return value.postscriptName.trim().toLowerCase();
};

const toArrayBuffer = (value: Buffer): ArrayBuffer => {
  if (value.buffer instanceof ArrayBuffer) {
    return value.buffer.slice(
      value.byteOffset,
      value.byteOffset + value.byteLength
    );
  }

  return new Uint8Array(value).buffer;
};

const getNameRecordValue = (
  nameRecord: Record<string, string> | undefined,
  fallback = ""
) => {
  if (!nameRecord) {
    return fallback;
  }

  return (
    nameRecord.en ||
    nameRecord["en-US"] ||
    Object.values(nameRecord).find((value) => typeof value === "string") ||
    fallback
  );
};

const readFontMetadataWithOpentype = async (
  filePath: string
): Promise<IndexedFont | null> => {
  try {
    const bytes = await readFile(filePath);
    const font = opentype.parse(toArrayBuffer(bytes));
    const family = getNameRecordValue(font.names.fontFamily).trim();
    const fullName = getNameRecordValue(font.names.fullName, family).trim();
    const postscriptName = getNameRecordValue(
      font.names.postScriptName,
      fullName
    ).trim();
    const style = getNameRecordValue(
      font.names.fontSubfamily,
      "Regular"
    ).trim();

    if (!(family && fullName && postscriptName && style)) {
      return null;
    }

    return {
      family,
      filePath,
      fullName,
      id: createFontId({ postscriptName }),
      postscriptName,
      style,
    };
  } catch {
    return null;
  }
};

const readFontMetadata = async (
  filePath: string
): Promise<IndexedFont | null> => {
  const fastResult = await readSfntFontMetadata(filePath);

  if (fastResult.kind === "ok") {
    return {
      ...fastResult.metadata,
      filePath,
      id: createFontId(fastResult.metadata),
    };
  }

  if (fastResult.kind === "invalid") {
    return null;
  }

  return readFontMetadataWithOpentype(filePath);
};

const collectFontFiles = async (directoryPath: string): Promise<string[]> => {
  try {
    const entries = await readdir(directoryPath, {
      recursive: true,
      withFileTypes: true,
    });

    return entries
      .filter((entry) => {
        return (
          entry.isFile() &&
          FONT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
        );
      })
      .map((entry) => path.join(entry.parentPath, entry.name));
  } catch {
    return [];
  }
};

const mapWithConcurrency = async <T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> => {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runWorker = async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await worker(items[currentIndex]);
    }
  };

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
};

const loadFontIndexCache = async (
  cachePath: string | null
): Promise<Record<string, CachedFontFileEntry>> => {
  if (!cachePath) {
    return {};
  }

  try {
    const raw = await readFile(cachePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<FontIndexCacheFile>;

    if (
      parsed.version !== FONT_INDEX_CACHE_VERSION ||
      !parsed.entries ||
      typeof parsed.entries !== "object"
    ) {
      return {};
    }

    return parsed.entries;
  } catch {
    return {};
  }
};

const saveFontIndexCache = async (
  cachePath: string | null,
  entries: Record<string, CachedFontFileEntry>
) => {
  if (!cachePath) {
    return;
  }

  try {
    await mkdir(path.dirname(cachePath), { recursive: true });
    await writeFile(
      cachePath,
      JSON.stringify({ entries, version: FONT_INDEX_CACHE_VERSION }),
      "utf8"
    );
  } catch {
    return;
  }
};

export const buildFontIndexFromDirectories = async (
  directories: readonly string[],
  cachePath: string | null = null
) => {
  const [directoryFiles, cachedEntries] = await Promise.all([
    Promise.all(
      directories.map((directoryPath) => collectFontFiles(directoryPath))
    ),
    loadFontIndexCache(cachePath),
  ]);
  const filePaths = directoryFiles.flat();
  const nextCacheEntries: Record<string, CachedFontFileEntry> = {};
  let cacheDirty = Object.keys(cachedEntries).length !== filePaths.length;

  const fonts = await mapWithConcurrency(
    filePaths,
    FONT_SCAN_CONCURRENCY,
    async (filePath) => {
      try {
        const fileStat = await stat(filePath);
        const cached = cachedEntries[filePath];

        if (
          cached &&
          cached.mtimeMs === fileStat.mtimeMs &&
          cached.size === fileStat.size
        ) {
          nextCacheEntries[filePath] = cached;
          return cached.font;
        }

        cacheDirty = true;
        const font = await readFontMetadata(filePath);
        nextCacheEntries[filePath] = {
          font,
          mtimeMs: fileStat.mtimeMs,
          size: fileStat.size,
        };
        return font;
      } catch {
        cacheDirty = true;
        return null;
      }
    }
  );

  const indexedFonts = new Map<string, IndexedFont>();

  for (const font of fonts) {
    if (!font || indexedFonts.has(font.id)) {
      continue;
    }

    indexedFonts.set(font.id, font);
  }

  if (cacheDirty && cachePath) {
    await saveFontIndexCache(cachePath, nextCacheEntries);
  }

  return indexedFonts;
};
