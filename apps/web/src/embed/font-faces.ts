import {
  createFontFaceDescriptor,
  getLocalFontId,
  type LocalFontDescriptor,
} from "@punchpress/punch-schema";
import type { PunchFontFace } from "./types";

type FontBytesLoader = (
  font: LocalFontDescriptor
) => Promise<ArrayBufferLike | null>;

export const createFontFaceBytesLoader = (
  faces: PunchFontFace[],
  fallback: FontBytesLoader
): FontBytesLoader => {
  const urlsById = new Map(
    faces.map((face) => [
      getLocalFontId(createFontFaceDescriptor(face)),
      face.src.url,
    ])
  );

  return async (font) => {
    const url = urlsById.get(getLocalFontId(font));

    if (!url) {
      return fallback(font);
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        `Unable to load font ${font.fullName} (${response.status}).`
      );
    }

    return response.arrayBuffer();
  };
};
