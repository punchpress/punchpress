import { getFontFaceKey, type LocalFontOption } from "@punchpress/punch-schema";
import { useEffect } from "react";
import { useEditor } from "./use-editor";

interface CachedSpecimenFace {
  alias: string;
  bytes: ArrayBuffer | null;
  face: FontFace;
}

const MAX_SPECIMEN_FACES = 80;
const specimenFaceCache = new Map<string, CachedSpecimenFace>();

const hashFontId = (value: string) => {
  let hash = 17;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 2_147_483_647;
  }
  return Math.abs(hash).toString(36);
};

const getSpecimenAlias = (fontId: string) => `specimen-${hashFontId(fontId)}`;

const ensureSpecimenFaceRegistered = (
  font: LocalFontOption,
  projectBytes: ArrayBuffer | null
) => {
  if (typeof FontFace === "undefined" || typeof document === "undefined") {
    return;
  }

  const cached = specimenFaceCache.get(font.id);
  if (cached && cached.bytes === projectBytes) {
    specimenFaceCache.delete(font.id);
    specimenFaceCache.set(font.id, cached);
    return;
  }

  if (cached) {
    document.fonts.delete(cached.face);
    specimenFaceCache.delete(font.id);
  }

  const alias = getSpecimenAlias(font.id);
  const source =
    projectBytes ??
    `local(${JSON.stringify(font.postscriptName)}),local(${JSON.stringify(font.fullName)})`;
  const face = new FontFace(alias, source);
  document.fonts.add(face);
  specimenFaceCache.set(font.id, { alias, bytes: projectBytes, face });

  while (specimenFaceCache.size > MAX_SPECIMEN_FACES) {
    const oldestEntry = specimenFaceCache.entries().next().value;
    if (!oldestEntry) {
      break;
    }
    const [oldestKey, oldestValue] = oldestEntry;
    specimenFaceCache.delete(oldestKey);
    document.fonts.delete(oldestValue.face);
  }
};

export const useSampleFamily = (
  font: LocalFontOption,
  ready: boolean,
  compare: boolean
) => {
  const editor = useEditor();
  const alias = getSpecimenAlias(font.id);
  useEffect(() => {
    if (ready) return;
    if (compare) {
      editor.nodes.fonts.preloadOptions([font]);
      return;
    }
    const project = editor.fonts.projectFonts.get(font.id);
    ensureSpecimenFaceRegistered(font, project?.bytes ?? null);
  }, [editor, font, ready, compare]);
  if (ready) return { fontFamily: editor.nodes.fonts.getPreviewFamily(font) };
  const key = getFontFaceKey(font);
  return {
    fontFamily: alias + "," + JSON.stringify(font.family),
    fontStyle: key.style,
    fontWeight: key.weight,
  };
};
