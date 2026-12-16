import { useEffect, useState } from "react";
import { renderSvgPreview } from "./svg-preview";
import type { PunchRecentDocument } from "./web-document-files-types";

let designPreviewModulePromise: Promise<
  typeof import("@punchpress/desktop-ipc/design-preview")
> | null = null;

const loadDesignPreview = () => {
  designPreviewModulePromise ??=
    import("@punchpress/desktop-ipc/design-preview").catch((error) => {
      designPreviewModulePromise = null;
      throw error;
    });
  return designPreviewModulePromise;
};

type RecentPreview = Awaited<ReturnType<typeof renderSvgPreview>>;

const MAX_CACHED_PREVIEWS = 300;
const previewCache = new Map<string, RecentPreview>();

const getPreviewCacheKey = (entry: PunchRecentDocument) => {
  return `${entry.filePath ?? entry.id}::${entry.lastOpenedAt}`;
};

const readCachedPreview = (key: string): RecentPreview | undefined => {
  if (!previewCache.has(key)) {
    return undefined;
  }

  const cached = previewCache.get(key) ?? null;
  previewCache.delete(key);
  previewCache.set(key, cached);
  return cached;
};

const writeCachedPreview = (key: string, value: RecentPreview) => {
  if (previewCache.has(key)) {
    previewCache.delete(key);
  } else if (previewCache.size >= MAX_CACHED_PREVIEWS) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey !== undefined) {
      previewCache.delete(oldestKey);
    }
  }

  previewCache.set(key, value);
};

export const clearRecentPreviewCache = () => {
  previewCache.clear();
};

const readPreview = async ({ filePath, fileHandle }: PunchRecentDocument) => {
  if (filePath) {
    return window.electron?.documentFiles.getRecentPreview(filePath);
  }
  if (
    !fileHandle ||
    (await fileHandle.queryPermission({ mode: "read" })) !== "granted"
  ) {
    return null;
  }
  const file = await fileHandle.getFile();
  if (file.name.toLowerCase().endsWith(".design")) {
    const { readDesignPreview } = await loadDesignPreview();
    return readDesignPreview(file);
  }
  if (
    file.size > 32 * 1024 * 1024 ||
    !file.name.toLowerCase().endsWith(".svg")
  ) {
    return null;
  }
  return file.arrayBuffer();
};

const thumbnail = async (entry: PunchRecentDocument) => {
  const bytes = await readPreview(entry);
  if (!bytes) return null;
  return renderSvgPreview(
    bytes,
    460,
    entry.fileName.toLowerCase().endsWith(".design")
      ? "image/png"
      : "image/svg+xml"
  );
};

const queue: (() => Promise<void>)[] = [];
let running = 0;
let pauseCount = 0;

const onTaskSettled = () => {
  running -= 1;
  pumpQueue();
};

const pumpQueue = () => {
  if (pauseCount > 0) {
    return;
  }

  while (running < 3 && queue.length > 0) {
    const task = queue.shift();
    if (!task) return;
    running += 1;
    void task().finally(onTaskSettled);
  }
};

export const pauseRecentPreviews = () => {
  pauseCount += 1;
};

export const resumeRecentPreviews = () => {
  pauseCount = Math.max(0, pauseCount - 1);
  if (pauseCount === 0) {
    pumpQueue();
  }
};

export const useRecentPreview = (entry: PunchRecentDocument) => {
  const cacheKey = getPreviewCacheKey(entry);
  const [element, ref] = useState<HTMLButtonElement | null>(null);
  const [preview, setPreview] = useState<RecentPreview | undefined>(() =>
    readCachedPreview(cacheKey)
  );

  useEffect(() => {
    const cached = readCachedPreview(cacheKey);
    if (cached !== undefined) {
      setPreview(cached);
      return;
    }

    setPreview(undefined);

    if (!element) {
      return;
    }

    let canceled = false;
    const observer = new IntersectionObserver(
      (items) => {
        if (!items.some((item) => item.isIntersecting)) return;
        observer.disconnect();
        queue.push(async () => {
          if (canceled) return;
          const existing = readCachedPreview(cacheKey);
          if (existing !== undefined) {
            setPreview(existing);
            return;
          }
          const result = await thumbnail(entry).catch(() => null);
          writeCachedPreview(cacheKey, result);
          if (!canceled) setPreview(result);
        });
        pumpQueue();
      },
      { rootMargin: "180px" }
    );
    observer.observe(element);
    return () => {
      canceled = true;
      observer.disconnect();
    };
  }, [cacheKey, element, entry]);

  return { ref, preview };
};
