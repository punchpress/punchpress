import {
  findFontFace,
  getLocalFontId,
  type LocalFontDescriptor,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";
import type { OpenTypeFont } from "./opentype-types";
import type { ProjectFontEntry } from "./project-fonts";

const editableFamilyById = new Map<string, string>();
const loadedEditableFamilies = new Set<string>();

export type FontBytesLoader = (
  font: LocalFontDescriptor
) => Promise<ArrayBufferLike | null>;

const hashString = (value: string) => {
  let hash = 17;
  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) % 2_147_483_647;
  }

  return Math.abs(hash).toString(36);
};

export const getEditableFamilyName = (font: LocalFontDescriptor): string => {
  const fontId = getLocalFontId(font);
  const existing = editableFamilyById.get(fontId);

  if (existing) {
    return existing;
  }

  const family = `warp-edit-${hashString(fontId)}`;
  editableFamilyById.set(fontId, family);
  return family;
};

export const fetchFontFaceBytes = async (face: PunchFontFace) => {
  const response = await fetch(face.src.url);
  return response.ok ? await response.arrayBuffer() : null;
};

interface ParsedFontEntry {
  bytes: ArrayBuffer;
  font: OpenTypeFont;
}

const MAX_PARSED_FONT_CACHE = 64;
const parsedFaceFontCache = new Map<string, ParsedFontEntry>();
const inFlightFaceFontLoads = new Map<string, Promise<ParsedFontEntry>>();
const parsedLoaderFontCaches = new WeakMap<
  FontBytesLoader,
  Map<string, ParsedFontEntry>
>();
const inFlightLoaderFontLoads = new WeakMap<
  FontBytesLoader,
  Map<string, Promise<ParsedFontEntry>>
>();

const getCachedParsedFont = (
  cache: Map<string, ParsedFontEntry>,
  key: string
): ParsedFontEntry | null => {
  const cached = cache.get(key);
  if (!cached) {
    return null;
  }

  cache.delete(key);
  cache.set(key, cached);
  return cached;
};

const setCachedParsedFont = (
  cache: Map<string, ParsedFontEntry>,
  key: string,
  entry: ParsedFontEntry
) => {
  cache.delete(key);
  cache.set(key, entry);

  while (cache.size > MAX_PARSED_FONT_CACHE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    cache.delete(oldestKey);
  }
};

const loadCachedOrParse = (
  cache: Map<string, ParsedFontEntry>,
  inFlight: Map<string, Promise<ParsedFontEntry>>,
  key: string,
  load: () => Promise<ParsedFontEntry>
): Promise<ParsedFontEntry> => {
  const cached = getCachedParsedFont(cache, key);
  if (cached) {
    return Promise.resolve(cached);
  }

  const pending = inFlight.get(key);
  if (pending) {
    return pending;
  }

  const request = load()
    .then((entry) => {
      setCachedParsedFont(cache, key, entry);
      return entry;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, request);
  return request;
};

const getLoaderMaps = (loader: FontBytesLoader) => {
  let cache = parsedLoaderFontCaches.get(loader);
  if (!cache) {
    cache = new Map();
    parsedLoaderFontCaches.set(loader, cache);
  }

  let inFlight = inFlightLoaderFontLoads.get(loader);
  if (!inFlight) {
    inFlight = new Map();
    inFlightLoaderFontLoads.set(loader, inFlight);
  }

  return { cache, inFlight };
};

const toArrayBuffer = (rawBytes: ArrayBufferLike): ArrayBuffer =>
  rawBytes instanceof ArrayBuffer
    ? rawBytes
    : new Uint8Array(rawBytes).slice().buffer;

export const loadFont = async (
  font: LocalFontDescriptor,
  loadFontBytes: FontBytesLoader | null,
  fontFaces: readonly PunchFontFace[],
  projectFonts: Map<string, ProjectFontEntry> | null | undefined
): Promise<ParsedFontEntry> => {
  const fontId = getLocalFontId(font);
  const projectFont = projectFonts?.get(fontId) ?? null;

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

  if (face) {
    const faceKey = `${face.src.url}:${fontId}`;
    try {
      return await loadCachedOrParse(
        parsedFaceFontCache,
        inFlightFaceFontLoads,
        faceKey,
        async () => {
          const faceBytes = await fetchFontFaceBytes(face);
          if (!faceBytes) {
            throw new Error(`Unable to fetch font bytes for ${font.fullName}.`);
          }
          const bytes = toArrayBuffer(faceBytes);
          return { bytes, font: opentype.parse(bytes) };
        }
      );
    } catch (error) {
      if (!loadFontBytes) {
        throw error;
      }
    }
  }

  if (!loadFontBytes) {
    throw new Error(`Unable to read font bytes for ${font.fullName}.`);
  }

  const { cache, inFlight } = getLoaderMaps(loadFontBytes);
  return await loadCachedOrParse(cache, inFlight, fontId, async () => {
    const rawBytes = await loadFontBytes(font);
    if (!rawBytes) {
      throw new Error(`Unable to read font bytes for ${font.fullName}.`);
    }

    const bytes = toArrayBuffer(rawBytes);
    return {
      bytes,
      font: opentype.parse(bytes),
    };
  });
};

export const ensureEditableFontFamilyLoaded = async (
  font: LocalFontDescriptor,
  bytes: ArrayBuffer
) => {
  if (typeof FontFace === "undefined" || typeof document === "undefined") {
    return;
  }

  const family = getEditableFamilyName(font);
  if (loadedEditableFamilies.has(family)) {
    return;
  }

  const fontFace = new FontFace(family, bytes);
  await fontFace.load();
  (document.fonts as unknown as Set<FontFace>).add(fontFace);
  loadedEditableFamilies.add(family);
};
