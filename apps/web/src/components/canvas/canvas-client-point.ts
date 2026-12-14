import type { Editor } from "@punchpress/engine";

interface CachedHostRectEntry {
  dirty: boolean;
  rect: DOMRect | null;
}

const cachedHostRects = new WeakMap<HTMLElement, CachedHostRectEntry>();

const markRectDirty = (entry: CachedHostRectEntry) => {
  entry.dirty = true;
};

export const getCachedHostRect = (host: HTMLElement): DOMRect => {
  let entry = cachedHostRects.get(host);

  if (!entry) {
    const nextEntry: CachedHostRectEntry = { dirty: true, rect: null };
    entry = nextEntry;
    cachedHostRects.set(host, nextEntry);

    const invalidate = () => markRectDirty(nextEntry);

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(invalidate);
      observer.observe(host);
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", invalidate, { passive: true });
      window.addEventListener("scroll", invalidate, {
        capture: true,
        passive: true,
      });
    }
  }

  if (entry.dirty || !entry.rect) {
    entry.rect = host.getBoundingClientRect();
    entry.dirty = false;
  }

  return entry.rect;
};

export const getCanvasClientPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
) => {
  const viewer = editor.viewerRef;
  const host = editor.hostRef;

  if (!(viewer && host && editor.viewport.zoom > 0)) {
    return { x: 0, y: 0 };
  }

  const rect = getCachedHostRect(host);

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};
