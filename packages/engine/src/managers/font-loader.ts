import {
  findFontFace,
  getLocalFontId,
  type LocalFontDescriptor,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";
import type { OpenTypeFont } from "../fonts/opentype-types";
import type { ProjectFontEntry } from "../fonts/project-fonts";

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

export const loadFont = async (
  font: LocalFontDescriptor,
  loadFontBytes: FontBytesLoader | null,
  fontFaces: readonly PunchFontFace[],
  projectFonts: Map<string, ProjectFontEntry> | null | undefined
): Promise<{ bytes: ArrayBuffer; font: OpenTypeFont }> => {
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
  const rawBytes =
    faceBytes ?? (loadFontBytes ? await loadFontBytes(font) : null);

  if (!rawBytes) {
    throw new Error(`Unable to read font bytes for ${font.fullName}.`);
  }

  const bytes =
    rawBytes instanceof ArrayBuffer
      ? rawBytes
      : new Uint8Array(rawBytes).slice().buffer;

  return {
    bytes,
    font: opentype.parse(bytes),
  };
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
