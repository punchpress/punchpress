import {
  areLocalFontsEqual,
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  findFontFace,
  getLocalFontId,
  type LocalFontDescriptor,
  type NodeDocument,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import type { FontDescriptorInput } from "../../document/state/store/editor-store-types";
import {
  ensureEditableFontFamilyLoaded,
  fetchFontFaceBytes,
  type FontBytesLoader,
  getEditableFamilyName,
  loadFont,
} from "./font-loader";
import type { OpenTypeFont } from "./opentype-types";
import {
  parseProjectFontEntry,
  type ProjectFontEntry,
  type ProjectFontInput,
} from "./project-fonts";

export const DEFAULT_EDITABLE_FONT_FAMILY = "system-ui, sans-serif";
export const IDLE_FONT_STATUS = "idle";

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

export interface FontManager {
  cache: Map<string, FontCacheEntry>;
  fontFaces: readonly PunchFontFace[];
  loadFontBytes: FontBytesLoader | null;
  onChange: () => void;
  projectFonts: Map<string, ProjectFontEntry>;
  projectFontsByPath: Map<string, ProjectFontEntry>;
}

export class FontManager {
  constructor({
    fontFaces = [],
    onChange,
  }: {
    fontFaces?: readonly PunchFontFace[];
    onChange: () => void;
  }) {
    this.cache = new Map();
    this.fontFaces = fontFaces;
    this.loadFontBytes = null;
    this.onChange = onChange;
    this.projectFonts = new Map();
    this.projectFontsByPath = new Map();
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

    if (cacheEntry?.status === "ready" || cacheEntry?.status === "loading") {
      return;
    }

    this.cache.set(fontId, {
      descriptor,
      status: "loading",
    });
    this.loadIntoCache(descriptor).catch((error) => {
      console.error("[fonts] unexpected error loading font into cache", error);
    });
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
      this.cache.set(fontId, {
        descriptor,
        editableFamily: getEditableFamilyName(descriptor),
        font: loadedFont,
        status: "ready",
      });
      this.onChange();
    } catch {
      this.cache.set(fontId, {
        descriptor,
        status: "error",
      });
      this.onChange();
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

    this.cache.set(getLocalFontId(descriptor), {
      descriptor,
      editableFamily: getEditableFamilyName(descriptor),
      font: loadedFont,
      status: "ready",
    });

    return loadedFont;
  }
}
