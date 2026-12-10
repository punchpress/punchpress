import {
  getLocalFontId,
  type LocalFontDescriptor,
} from "@punchpress/punch-schema";
import type { PunchFontFace } from "./types";

type FontBytesLoader = (
  font: LocalFontDescriptor
) => Promise<ArrayBufferLike | null>;

const WEIGHT_NAMES: Record<string, string> = {
  "100": "Thin",
  "200": "ExtraLight",
  "300": "Light",
  "500": "Medium",
  "600": "SemiBold",
  "700": "Bold",
  "800": "ExtraBold",
  "900": "Black",
};

export const toFontDescriptor = (face: PunchFontFace): LocalFontDescriptor => {
  const style =
    [
      WEIGHT_NAMES[face.weight ?? "400"],
      face.style === "italic" ? "Italic" : null,
    ]
      .filter(Boolean)
      .join(" ") || "Regular";

  return {
    family: face.family,
    fullName: `${face.family} ${style}`,
    postscriptName: `${face.family}-${style}`.replace(/\s+/g, ""),
    style,
  };
};

export const createFontFaceBytesLoader = (
  faces: PunchFontFace[],
  fallback: FontBytesLoader
): FontBytesLoader => {
  const urlsById = new Map(
    faces.map((face) => [getLocalFontId(toFontDescriptor(face)), face.src.url])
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
