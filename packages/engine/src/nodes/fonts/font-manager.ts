import {
  areLocalFontsEqual,
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  findFontFace,
  getLocalFontId,
  type NodeDocument,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import type { FontDescriptorInput } from "../../document";
import { FontLoadQueue } from "./font-load-queue";
import {
  ensureEditableFontFamilyLoaded,
  fetchFontFaceBytes,
  type FontBytesLoader,
  getEditableFamilyName,
  loadFont,
} from "./font-loader";
import {
  type FontCacheEntry,
  FontStateRegistry,
  touchFontCacheEntry,
} from "./font-state-registry";
import type { OpenTypeFont } from "./opentype-types";
import {
  parseProjectFontEntry,
  type ProjectFontEntry,
  type ProjectFontInput,
} from "./project-fonts";

export const DEFAULT_EDITABLE_FONT_FAMILY = "system-ui, sans-serif";
export const IDLE_FONT_STATUS = "idle";
export type { FontCacheEntry } from "./font-state-registry";

export class FontManager {
  cache = new Map<string, FontCacheEntry>();
  fontFaces: readonly PunchFontFace[];
  getProtectedFontIds?: () => ReadonlySet<string>;
  loadFontBytes: FontBytesLoader | null = null;
  onChange: (changedFontId?: string) => void;
  projectFonts = new Map<string, ProjectFontEntry>();
  projectFontsByPath = new Map<string, ProjectFontEntry>();
  private readonly loadQueue = new FontLoadQueue();
  private readonly stateRegistry = new FontStateRegistry();

  constructor({
    fontFaces = [],
    getProtectedFontIds,
    onChange,
  }: {
    fontFaces?: readonly PunchFontFace[];
    getProtectedFontIds?: () => ReadonlySet<string>;
    onChange: (changedFontId?: string) => void;
  }) {
    this.fontFaces = fontFaces;
    this.getProtectedFontIds = getProtectedFontIds;
    this.onChange = onChange;
  }

  private notifyFontChanged(fontId: string) {
    this.stateRegistry.bump(fontId);
    this.onChange(fontId);
  }

  private touchCacheEntry(fontId: string, entry: FontCacheEntry) {
    touchFontCacheEntry(
      this.cache,
      fontId,
      entry,
      this.projectFonts,
      this.getProtectedFontIds
    );
  }

  clearCache() {
    this.loadQueue.clear();
    this.cache.clear();
    this.stateRegistry.clearAll();
  }

  getFontRevision(font: FontDescriptorInput): number {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    return this.stateRegistry.getRevision(getLocalFontId(descriptor));
  }

  subscribeFontState(
    font: FontDescriptorInput,
    listener: () => void
  ): () => void {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    return this.stateRegistry.subscribe(getLocalFontId(descriptor), listener);
  }

  setFontBytesLoader(loadFontBytes: FontBytesLoader | null) {
    this.loadFontBytes = loadFontBytes;
  }

  setProjectFonts(entries: readonly ProjectFontInput[]): ProjectFontEntry[] {
    this.projectFonts.clear();
    this.projectFontsByPath.clear();
    const parsed: ProjectFontEntry[] = [];

    for (const input of entries) {
      const entry = parseProjectFontEntry(input);

      if (!entry) {
        continue;
      }

      this.projectFonts.set(entry.id, entry);

      if (entry.relativePath) {
        this.projectFontsByPath.set(entry.relativePath, entry);
      }

      if (this.cache.get(entry.id)?.status === "error") {
        this.cache.delete(entry.id);
        this.notifyFontChanged(entry.id);
      }

      parsed.push(entry);
    }

    return parsed;
  }

  getProjectFontEntries(): ProjectFontEntry[] {
    return [...this.projectFonts.values()];
  }

  getProjectFontByPath(relativePath: string): ProjectFontEntry | null {
    return this.projectFontsByPath.get(relativePath) ?? null;
  }

  async readFontBytes(font: FontDescriptorInput): Promise<ArrayBuffer | null> {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const fontId = getLocalFontId(descriptor);
    const projectFont = this.projectFonts.get(fontId);

    if (projectFont) {
      return projectFont.bytes.slice(0);
    }

    const face = findFontFace(this.fontFaces, descriptor);
    if (face) {
      const faceBytes = await fetchFontFaceBytes(face).catch(() => null);
      if (faceBytes) {
        return faceBytes;
      }
    }

    if (this.loadFontBytes) {
      try {
        const bytes = await this.loadFontBytes(descriptor);
        if (!bytes) {
          return null;
        }
        return bytes instanceof ArrayBuffer
          ? bytes
          : new Uint8Array(bytes).slice().buffer;
      } catch {
        return null;
      }
    }

    return null;
  }

  preload(nodes: readonly NodeDocument[]) {
    for (const node of nodes) {
      if ("font" in node) {
        this.ensureLoaded(node.font);
      }
    }
  }

  preloadFont(font: FontDescriptorInput) {
    this.ensureLoaded(font);
  }

  getCacheEntry(font: FontDescriptorInput): FontCacheEntry | null {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    return this.cache.get(getLocalFontId(descriptor)) || null;
  }

  getLoadState(font: FontDescriptorInput) {
    return this.getCacheEntry(font)?.status || IDLE_FONT_STATUS;
  }

  ensureLoaded(font: FontDescriptorInput) {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const fontId = getLocalFontId(descriptor);
    const cacheEntry = this.cache.get(fontId);

    if (cacheEntry?.status === "ready") {
      this.touchCacheEntry(fontId, cacheEntry);
      return;
    }

    if (cacheEntry?.status === "loading") {
      this.loadQueue.enqueue(fontId, () => this.loadIntoCache(descriptor));
      return;
    }

    this.touchCacheEntry(fontId, {
      descriptor,
      status: "loading",
    });
    this.stateRegistry.emit(fontId);
    this.loadQueue.enqueue(fontId, () =>
      this.loadIntoCache(descriptor).catch((error) => {
        console.error(
          "[fonts] unexpected error loading font into cache",
          error
        );
      })
    );
  }

  getLoadedFont(font: FontDescriptorInput): OpenTypeFont | null {
    const cacheEntry = this.getCacheEntry(font);
    return cacheEntry?.status === "ready" ? cacheEntry.font : null;
  }

  getEditableFontFamily(font: FontDescriptorInput) {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const cacheEntry = this.getCacheEntry(descriptor);

    if (cacheEntry?.status === "ready" && cacheEntry.editableFamily) {
      return cacheEntry.editableFamily;
    }

    return descriptor.family
      ? `"${descriptor.family}", ${DEFAULT_EDITABLE_FONT_FAMILY}`
      : DEFAULT_EDITABLE_FONT_FAMILY;
  }

  async loadIntoCache(font: FontDescriptorInput) {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const fontId = getLocalFontId(descriptor);

    try {
      const { bytes, font: loadedFont } = await loadFont(
        descriptor,
        this.loadFontBytes,
        this.fontFaces,
        this.projectFonts
      );
      await ensureEditableFontFamilyLoaded(descriptor, bytes);
      this.touchCacheEntry(fontId, {
        descriptor,
        editableFamily: getEditableFamilyName(descriptor),
        font: loadedFont,
        status: "ready",
      });
      this.notifyFontChanged(fontId);
    } catch {
      this.touchCacheEntry(fontId, {
        descriptor,
        status: "error",
      });
      this.notifyFontChanged(fontId);
    }
  }

  async loadFontForExport(font: FontDescriptorInput): Promise<OpenTypeFont> {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const cached = this.getCacheEntry(descriptor);

    if (
      cached?.status === "ready" &&
      areLocalFontsEqual(cached.descriptor, descriptor)
    ) {
      return cached.font;
    }

    const { bytes, font: loadedFont } = await loadFont(
      descriptor,
      this.loadFontBytes,
      this.fontFaces,
      this.projectFonts
    );
    await ensureEditableFontFamilyLoaded(descriptor, bytes).catch(
      () => undefined
    );

    this.touchCacheEntry(getLocalFontId(descriptor), {
      descriptor,
      editableFamily: getEditableFamilyName(descriptor),
      font: loadedFont,
      status: "ready",
    });

    return loadedFont;
  }
}
