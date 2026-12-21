import type { Bounds, Editor } from "@punchpress/engine";
import { createOverviewRasters } from "./overview-rasters";
import { paintNodeSubtreeToContext } from "./paint-canvas2d-node";

const MAX_CACHE_EDGE = 320;
const MIN_CACHE_EDGE = 64;
const MAX_CACHED_ARTBOARDS = 240;

export interface CachedArtboardBitmap {
  canvas: HTMLCanvasElement;
  contentKey: string;
  fontRevision: number;
  nodesRef: readonly unknown[];
  pixelHeight: number;
  pixelWidth: number;
  rasters: ReturnType<typeof createOverviewRasters>;
  worldBounds: Bounds;
}

export interface ArtboardBitmapCache {
  clear(): void;
  subscribe(listener: () => void): () => void;
  getOrPaint(
    editor: Editor,
    artboardId: string,
    defer?: () => void
  ): CachedArtboardBitmap | null;
}

const cachesByEditor = new WeakMap<Editor, ArtboardBitmapCache>();

const hashCombine = (hash: number, value: number): number => {
  return Math.imul(hash ^ value, 16_777_619) >>> 0;
};

const hashString = (hash: number, text: string): number => {
  let next = hash;
  for (let index = 0; index < text.length; index += 1) {
    next = hashCombine(next, text.charCodeAt(index));
  }
  return next;
};

const computeArtboardContentKey = (
  editor: Editor,
  artboardId: string,
  bounds: Bounds
): string => {
  const artboard = editor.nodes.get(artboardId);
  if (!artboard || artboard.type !== "artboard") {
    return "";
  }

  const fontRevision = editor.getState().fontRevision ?? 0;
  let hash = 2_166_136_261;
  hash = hashString(hash, String(artboard.background ?? ""));
  hash = hashCombine(hash, Math.round(bounds.width * 10));
  hash = hashCombine(hash, Math.round(bounds.height * 10));
  hash = hashCombine(hash, fontRevision);

  const stack = [...editor.nodes.getChildIds(artboardId)];
  let count = 0;

  while (stack.length > 0) {
    const childId = stack.pop();
    if (!childId) {
      continue;
    }

    const child = editor.nodes.get(childId);
    if (!child || child.visible === false) {
      continue;
    }

    count += 1;
    hash = hashString(hash, childId);
    hash = hashCombine(hash, editor.nodes.getArtRevision(childId));
    const transform = "transform" in child ? child.transform : null;
    if (transform) {
      hash = hashCombine(hash, Math.round((transform.x - bounds.minX) * 10));
      hash = hashCombine(hash, Math.round((transform.y - bounds.minY) * 10));
      hash = hashCombine(hash, Math.round((transform.rotation ?? 0) * 100));
      hash = hashCombine(hash, Math.round((transform.scaleX ?? 1) * 1000));
      hash = hashCombine(hash, Math.round((transform.scaleY ?? 1) * 1000));
    }

    if (child.type === "group") {
      for (const grandChildId of editor.nodes.getChildIds(childId)) {
        stack.push(grandChildId);
      }
    }
  }

  return `${count}:${hash}`;
};

const computeCacheDimensions = (bounds: Bounds) => {
  const maxDim = Math.max(bounds.width, bounds.height, 1);
  const scale = Math.min(1, MAX_CACHE_EDGE / maxDim);
  const pixelWidth = Math.max(
    MIN_CACHE_EDGE,
    Math.min(MAX_CACHE_EDGE, Math.ceil(bounds.width * scale))
  );
  const pixelHeight = Math.max(
    MIN_CACHE_EDGE,
    Math.min(MAX_CACHE_EDGE, Math.ceil(bounds.height * scale))
  );

  return { pixelHeight, pixelWidth };
};

const paintArtboardBitmap = (
  editor: Editor,
  artboardId: string,
  bounds: Bounds,
  contentKey: string,
  existing: CachedArtboardBitmap | undefined,
  requestFrame: () => void
): CachedArtboardBitmap | null => {
  if (typeof document === "undefined") {
    return null;
  }

  const artboard = editor.nodes.get(artboardId);
  if (!artboard || artboard.type !== "artboard") {
    return null;
  }

  const { pixelHeight, pixelWidth } = computeCacheDimensions(bounds);
  const canvas = existing?.canvas ?? document.createElement("canvas");
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pixelWidth, pixelHeight);

  const isTransparent = editor.nodes.isTransparentArtboardBackground(
    artboard.background
  );
  ctx.fillStyle = isTransparent
    ? "#ffffff"
    : (artboard.background ?? "#ffffff");
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  const scaleX = pixelWidth / Math.max(1, bounds.width);
  const scaleY = pixelHeight / Math.max(1, bounds.height);

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.translate(-bounds.minX, -bounds.minY);

  const rasters = createOverviewRasters(editor, requestFrame);
  for (const childId of editor.nodes.getChildIds(artboardId)) {
    paintNodeSubtreeToContext(editor, ctx, childId, rasters.draw);
  }

  ctx.restore();

  return {
    canvas,
    contentKey,
    fontRevision: editor.getState().fontRevision ?? 0,
    nodesRef: editor.nodes.all,
    pixelHeight,
    pixelWidth,
    rasters,
    worldBounds: bounds,
  };
};

const createArtboardBitmapCache = (): ArtboardBitmapCache => {
  const entries = new Map<string, CachedArtboardBitmap>();
  const listeners = new Set<() => void>();
  const invalidate = () => {
    for (const listener of listeners) listener();
  };

  const touch = (key: string, entry: CachedArtboardBitmap) => {
    entries.delete(key);
    entries.set(key, entry);

    while (entries.size > MAX_CACHED_ARTBOARDS) {
      const oldestKey = entries.keys().next().value;
      if (!oldestKey) {
        break;
      }
      entries.get(oldestKey)?.rasters.dispose();
      entries.delete(oldestKey);
    }
  };

  return {
    clear() {
      for (const entry of entries.values()) {
        entry.rasters.dispose();
      }
      entries.clear();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getOrPaint(editor, artboardId, defer) {
      const state = editor.getState();
      const fontRevision = state.fontRevision ?? 0;
      const cached = entries.get(artboardId);

      const valid = cached && !cached.rasters.dirty;
      if (
        valid &&
        cached.nodesRef === state.nodes &&
        cached.fontRevision === fontRevision
      ) {
        return cached;
      }

      const bounds = editor.nodes.getWorldBounds(artboardId);
      if (!(bounds && bounds.width > 0 && bounds.height > 0)) {
        return null;
      }

      const contentKey = computeArtboardContentKey(editor, artboardId, bounds);
      if (valid && cached.contentKey === contentKey) {
        cached.nodesRef = state.nodes;
        cached.fontRevision = fontRevision;
        touch(artboardId, cached);
        return cached;
      }

      if (defer) {
        defer();
        return cached ?? null;
      }

      const painted = paintArtboardBitmap(
        editor,
        artboardId,
        bounds,
        contentKey,
        cached,
        invalidate
      );
      if (!painted) {
        return null;
      }

      cached?.rasters.dispose();
      touch(artboardId, painted);
      return painted;
    },
  };
};

export const getArtboardBitmapCache = (editor: Editor): ArtboardBitmapCache => {
  let cache = cachesByEditor.get(editor);
  if (!cache) {
    cache = createArtboardBitmapCache();
    cachesByEditor.set(editor, cache);
  }
  return cache;
};
