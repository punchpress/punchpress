import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import type { OpenTypeFont } from "./opentype-types";

export const MAX_FONT_MANAGER_CACHE = 64;

export type FontCacheEntry =
  | {
      descriptor: LocalFontDescriptor;
      status: "error" | "loading";
    }
  | {
      descriptor: LocalFontDescriptor;
      editableFamily: string;
      font: OpenTypeFont;
      status: "ready";
    };

export class FontStateRegistry {
  private clearRevision = 0;
  private readonly listenersById = new Map<string, Set<() => void>>();
  private nextRevision = 0;
  private readonly revisionsById = new Map<string, number>();

  bump(fontId: string) {
    this.nextRevision += 1;
    this.revisionsById.set(fontId, this.nextRevision);
    this.emit(fontId);
  }

  emit(fontId: string) {
    const listeners = this.listenersById.get(fontId);
    if (!listeners) {
      return;
    }

    for (const listener of listeners) {
      listener();
    }
  }

  clearAll() {
    this.revisionsById.clear();
    this.nextRevision += 1;
    this.clearRevision = this.nextRevision;

    for (const listeners of this.listenersById.values()) {
      for (const listener of listeners) {
        listener();
      }
    }
  }

  getRevision(fontId: string) {
    return this.revisionsById.get(fontId) ?? this.clearRevision;
  }

  subscribe(fontId: string, listener: () => void) {
    let listeners = this.listenersById.get(fontId);
    if (!listeners) {
      listeners = new Set();
      this.listenersById.set(fontId, listeners);
    }

    listeners.add(listener);
    return () => {
      const current = this.listenersById.get(fontId);
      current?.delete(listener);
      if (current?.size === 0) {
        this.listenersById.delete(fontId);
      }
    };
  }
}

export const touchFontCacheEntry = (
  cache: Map<string, FontCacheEntry>,
  fontId: string,
  entry: FontCacheEntry,
  projectFonts: ReadonlyMap<string, unknown>,
  getProtectedFontIds?: () => ReadonlySet<string>
) => {
  cache.delete(fontId);
  cache.set(fontId, entry);

  if (cache.size <= MAX_FONT_MANAGER_CACHE) {
    return;
  }

  const protectedIds = getProtectedFontIds?.();
  for (const [id, candidate] of cache) {
    if (cache.size <= MAX_FONT_MANAGER_CACHE) {
      break;
    }

    if (
      candidate.status === "loading" ||
      projectFonts.has(id) ||
      protectedIds?.has(id)
    ) {
      continue;
    }

    cache.delete(id);
  }
};
