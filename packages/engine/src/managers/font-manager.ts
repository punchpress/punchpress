import {
  areLocalFontsEqual,
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  findFontFace,
  getLocalFontId,
  type LocalFontDescriptor,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";
import {
  parseProjectFontEntry,
  type ProjectFontEntry,
  type ProjectFontInput,
} from "../fonts/project-fonts";

const editableFamilyById = new Map<string, string>();
const loadedEditableFamilies = new Set<string>();

export const DEFAULT_EDITABLE_FONT_FAMILY = "system-ui, sans-serif";
export const IDLE_FONT_STATUS = "idle";

const hashString = (value: string) => {
  let hash = 17;
  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) % 2_147_483_647;
  }

  return Math.abs(hash).toString(36);
};

const getEditableFamilyName = (font) => {
  const fontId = getLocalFontId(font);

  if (editableFamilyById.has(fontId)) {
    return editableFamilyById.get(fontId);
  }

  const family = `warp-edit-${hashString(fontId)}`;
  editableFamilyById.set(fontId, family);
  return family;
};

// Project-local fonts (./fonts/*.{otf,ttf}) win first, then host-supplied
// faces, then local system font access.
const loadFont = async (font, loadFontBytes, fontFaces, projectFonts) => {
  const projectFont = projectFonts?.get(getLocalFontId(font)) ?? null;

  if (projectFont) {
    return {
      bytes: projectFont.bytes.slice(0),
      font: opentype.parse(projectFont.bytes.slice(0)),
    };
  }

  const face = findFontFace(fontFaces, font);

  if (!(face || loadFontBytes)) {
    throw new Error("No local font bytes loader is configured.");
  }

  const faceBytes = face
    ? await fetchFontFaceBytes(face).catch(() => null)
    : null;
  const bytes = faceBytes ?? (loadFontBytes ? await loadFontBytes(font) : null);

  if (!bytes) {
    throw new Error(`Unable to read font bytes for ${font.fullName}.`);
  }

  return {
    bytes,
    font: opentype.parse(bytes),
  };
};

const fetchFontFaceBytes = async (face: PunchFontFace) => {
  const response = await fetch(face.src.url);
  return response.ok ? await response.arrayBuffer() : null;
};

const ensureEditableFontFamilyLoaded = async (font, bytes) => {
  if (typeof FontFace === "undefined" || typeof document === "undefined") {
    return;
  }

  const family = getEditableFamilyName(font);
  if (loadedEditableFamilies.has(family)) {
    return;
  }

  const fontFace = new FontFace(family, bytes);
  await fontFace.load();
  // @ts-expect-error TODO(typecheck-baseline): FontFaceSet.add not in TS5.9 DOM lib
  document.fonts.add(fontFace);
  loadedEditableFamilies.add(family);
};

export interface FontManager {
  cache: any;
  fontFaces: readonly PunchFontFace[];
  loadFontBytes: any;
  onChange: any;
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

  setFontBytesLoader(loadFontBytes) {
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

  async readFontBytes(font: LocalFontDescriptor): Promise<ArrayBuffer | null> {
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
        return bytes ?? null;
      } catch {
        return null;
      }
    }

    return null;
  }

  preload(nodes) {
    for (const node of nodes) {
      this.ensureLoaded(node.font);
    }
  }

  preloadFont(font) {
    this.ensureLoaded(font);
  }

  getCacheEntry(font) {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    return this.cache.get(getLocalFontId(descriptor)) || null;
  }

  getLoadState(font) {
    return this.getCacheEntry(font)?.status || IDLE_FONT_STATUS;
  }

  ensureLoaded(font) {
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
    this.loadIntoCache(descriptor).catch(() => undefined);
  }

  getLoadedFont(font) {
    const cacheEntry = this.getCacheEntry(font);
    return cacheEntry?.status === "ready" ? cacheEntry.font : null;
  }

  getEditableFontFamily(font) {
    const descriptor = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    const cacheEntry = this.getCacheEntry(descriptor);

    if (cacheEntry?.status === "ready" && cacheEntry.editableFamily) {
      return cacheEntry.editableFamily;
    }

    return descriptor.family
      ? `"${descriptor.family}", ${DEFAULT_EDITABLE_FONT_FAMILY}`
      : DEFAULT_EDITABLE_FONT_FAMILY;
  }

  async loadIntoCache(font) {
    const descriptor = createLocalFontDescriptor(font);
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

  async loadFontForExport(font) {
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
