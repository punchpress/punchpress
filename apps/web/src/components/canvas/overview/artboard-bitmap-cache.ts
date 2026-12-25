import type { Bounds, Editor } from "@punchpress/engine";
import { createOverviewRasters } from "./overview-rasters";
import { paintNodeSubtreeToContext } from "./paint-canvas2d-node";

const MAX_BITMAP_EDGE = 1280;
const BITMAP_EDGES = [160, 320, 640, MAX_BITMAP_EDGE];
const MAX_CACHED_PIXELS = 48_000_000;

export interface CachedArtboardBitmap {
  canvas: HTMLCanvasElement;
  content: readonly unknown[];
  edge: number;
  fontRevision: number;
  nodes: readonly unknown[];
  rasters: ReturnType<typeof createOverviewRasters>;
}

export interface ArtboardBitmapCache {
  subscribe(listener: () => void): () => void;
  getOrPaint(
    editor: Editor,
    artboardId: string,
    deviceEdge: number,
    defer?: () => void
  ): CachedArtboardBitmap | null;
}

const cachesByEditor = new WeakMap<Editor, ArtboardBitmapCache>();

const getBitmapEdge = (deviceEdge: number) =>
  BITMAP_EDGES.find((edge) => edge >= deviceEdge) ?? MAX_BITMAP_EDGE;

const getContent = (editor: Editor, artboardId: string): readonly unknown[] => {
  const content: unknown[] = [];
  const visit = (nodeId: string) => {
    content.push(editor.nodes.get(nodeId));
    for (const childId of editor.nodes.getChildIds(nodeId)) visit(childId);
  };
  visit(artboardId);
  return content;
};

const isSameContent = (left: readonly unknown[], right: readonly unknown[]) =>
  left.length === right.length &&
  left.every((value, index) => value === right[index]);

const paintArtboardBitmap = (
  editor: Editor,
  artboardId: string,
  bounds: Bounds,
  edge: number,
  content: readonly unknown[],
  requestFrame: () => void
): CachedArtboardBitmap | null => {
  const artboard = editor.nodes.get(artboardId);
  const scale = edge / Math.max(bounds.width, bounds.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(bounds.width * scale));
  canvas.height = Math.max(1, Math.ceil(bounds.height * scale));
  const context = canvas.getContext("2d");
  if (!(context && artboard?.type === "artboard")) return null;

  context.scale(canvas.width / bounds.width, canvas.height / bounds.height);
  context.translate(-bounds.minX, -bounds.minY);
  const rasters = createOverviewRasters(editor, requestFrame);
  for (const childId of editor.nodes.getChildIds(artboardId)) {
    paintNodeSubtreeToContext(editor, context, childId, rasters.draw);
  }

  if (
    artboard.background &&
    !editor.nodes.isTransparentArtboardBackground(artboard.background)
  ) {
    context.resetTransform();
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = artboard.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  return {
    canvas,
    content,
    edge,
    fontRevision: editor.getState().fontRevision,
    nodes: editor.getState().nodes,
    rasters,
  };
};

const createArtboardBitmapCache = (): ArtboardBitmapCache => {
  const entries = new Map<string, CachedArtboardBitmap>();
  const listeners = new Set<() => void>();
  let cachedPixels = 0;
  const invalidate = () => {
    for (const listener of listeners) listener();
  };

  const drop = (key: string) => {
    const entry = entries.get(key);
    if (!entry) return;
    entries.delete(key);
    entry.rasters.dispose();
    cachedPixels -= entry.canvas.width * entry.canvas.height;
  };

  const store = (key: string, entry: CachedArtboardBitmap) => {
    drop(key);
    entries.set(key, entry);
    cachedPixels += entry.canvas.width * entry.canvas.height;
    for (const oldest of entries.keys()) {
      if (cachedPixels <= MAX_CACHED_PIXELS || oldest === key) break;
      drop(oldest);
    }
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getOrPaint(editor, artboardId, deviceEdge, defer) {
      const { fontRevision, nodes } = editor.getState();
      const edge = getBitmapEdge(deviceEdge);
      const cached = entries.get(artboardId);
      const unchanged =
        cached?.nodes === nodes && cached.fontRevision === fontRevision;
      const content =
        cached && unchanged ? cached.content : getContent(editor, artboardId);

      if (
        cached &&
        !cached.rasters.dirty &&
        cached.edge >= edge &&
        cached.fontRevision === fontRevision &&
        isSameContent(cached.content, content)
      ) {
        cached.nodes = nodes;
        entries.delete(artboardId);
        entries.set(artboardId, cached);
        return cached;
      }

      if (defer) {
        defer();
        return cached ?? null;
      }

      const bounds = editor.nodes.getWorldBounds(artboardId);
      if (!(bounds && bounds.width > 0 && bounds.height > 0)) return null;

      const painted = paintArtboardBitmap(
        editor,
        artboardId,
        bounds,
        edge,
        content,
        invalidate
      );
      if (!painted) return null;
      if (cached && painted.rasters.pending) painted.canvas = cached.canvas;
      store(artboardId, painted);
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
