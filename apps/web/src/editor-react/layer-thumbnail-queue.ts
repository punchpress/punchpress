import {
  isLayerListScrolling,
  subscribeLayerListScroll,
} from "./layer-scroll-activity";

export type LayerThumbnail = string | HTMLCanvasElement;

const IDLE_TIMEOUT_MS = 250;
const IDLE_SLICE_BUDGET_MS = 4;
const MAX_CACHED_THUMBNAILS = 400;

interface ThumbnailCacheEntry {
  key: string;
  value: LayerThumbnail | null;
}

const cacheByEditor = new WeakMap<object, Map<string, ThumbnailCacheEntry>>();

const getEditorThumbnailCache = (editor: object) => {
  let entries = cacheByEditor.get(editor);

  if (!entries) {
    entries = new Map();
    cacheByEditor.set(editor, entries);
  }

  return entries;
};

export const readCachedThumbnail = (
  editor: object,
  slotKey: string,
  revisionKey: string
): { hit: true; value: LayerThumbnail | null } | { hit: false } => {
  const cache = getEditorThumbnailCache(editor);
  const entry = cache.get(slotKey);

  if (!entry || entry.key !== revisionKey) {
    return { hit: false };
  }

  cache.delete(slotKey);
  cache.set(slotKey, entry);
  return { hit: true, value: entry.value };
};

export const writeCachedThumbnail = (
  editor: object,
  slotKey: string,
  revisionKey: string,
  value: LayerThumbnail | null
) => {
  const cache = getEditorThumbnailCache(editor);

  if (cache.has(slotKey)) {
    cache.delete(slotKey);
  } else if (cache.size >= MAX_CACHED_THUMBNAILS) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }

  cache.set(slotKey, { key: revisionKey, value });
};

export interface ThumbnailJob {
  canceled: boolean;
  run: () => void;
}

const jobQueue: ThumbnailJob[] = [];
let queueHandle: number | null = null;
let scrollSubscribed = false;

const scheduleQueueFlush = () => {
  if (queueHandle !== null || jobQueue.length === 0 || isLayerListScrolling()) {
    return;
  }

  const flush = (deadline?: { timeRemaining?: () => number }) => {
    queueHandle = null;

    if (isLayerListScrolling()) {
      return;
    }

    const start = performance.now();
    let ran = 0;

    while (jobQueue.length > 0) {
      const job = jobQueue.pop();

      if (!job || job.canceled) {
        continue;
      }

      job.run();
      ran += 1;

      const elapsed = performance.now() - start;
      const remaining = deadline?.timeRemaining?.() ?? IDLE_SLICE_BUDGET_MS;

      if (ran >= 1 && (elapsed >= IDLE_SLICE_BUDGET_MS || remaining <= 1)) {
        break;
      }
    }

    if (jobQueue.length > 0) {
      scheduleQueueFlush();
    }
  };

  queueHandle =
    typeof requestIdleCallback === "function"
      ? requestIdleCallback(flush, { timeout: IDLE_TIMEOUT_MS })
      : window.setTimeout(() => flush(), 32);
};

export const enqueueThumbnailJob = (run: () => void): ThumbnailJob => {
  if (!scrollSubscribed) {
    scrollSubscribed = true;
    subscribeLayerListScroll((active) => {
      if (!active && jobQueue.length > 0) {
        scheduleQueueFlush();
      }
    });
  }

  const job: ThumbnailJob = { canceled: false, run };
  jobQueue.push(job);
  scheduleQueueFlush();
  return job;
};
