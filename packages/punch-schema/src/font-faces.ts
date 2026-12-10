import type { LocalFontDescriptor } from "./local-fonts";

// tldraw `styles/TLFontFace.ts`: the app supplies `@font-face` sources;
// documents only name the face they use.
export interface PunchFontFaceSource {
  format?: string;
  url: string;
}

export interface PunchFontFace {
  family: string;
  postscriptName?: string;
  src: PunchFontFaceSource;
  style?: string;
  weight?: string;
}

export interface FontFaceKey {
  family: string;
  style: "italic" | "normal";
  weight: string;
}

const WEIGHT_BY_NAME: Array<[RegExp, string]> = [
  [/\b(thin|hairline)\b/i, "100"],
  [/\b(extra|ultra)[ -]?light\b/i, "200"],
  [/\blight\b/i, "300"],
  [/\bmedium\b/i, "500"],
  [/\b(semi|demi)[ -]?bold\b/i, "600"],
  [/\b(extra|ultra)[ -]?bold\b/i, "800"],
  [/\b(black|heavy)\b/i, "900"],
  [/\bbold\b/i, "700"],
];

// A document font names its face by family + subfamily ("Bold Italic"); a
// font face names it by family + CSS weight + style.
export const getFontFaceKey = (
  font: Pick<LocalFontDescriptor, "family" | "style">
): FontFaceKey => {
  const style = font.style ?? "";
  const weight = WEIGHT_BY_NAME.find(([pattern]) => pattern.test(style))?.[1];

  return {
    family: font.family.trim().toLowerCase(),
    style: /\b(italic|oblique)\b/i.test(style) ? "italic" : "normal",
    weight: weight ?? "400",
  };
};

export const getFontFaceKeyId = (key: FontFaceKey) => {
  return `${key.family}|${key.weight}|${key.style}`;
};

export const findFontFace = (
  faces: readonly PunchFontFace[],
  font: Pick<LocalFontDescriptor, "family" | "postscriptName" | "style">
) => {
  const exact = faces.find(
    (face) =>
      face.postscriptName &&
      face.postscriptName.toLowerCase() === font.postscriptName?.toLowerCase()
  );

  if (exact) {
    return exact;
  }

  const target = getFontFaceKeyId(getFontFaceKey(font));

  return (
    faces.find((face) => {
      const key = {
        family: face.family.trim().toLowerCase(),
        style: face.style === "italic" || face.style === "oblique" ? "italic" : "normal",
        weight: normalizeWeight(face.weight),
      } as FontFaceKey;

      return getFontFaceKeyId(key) === target;
    }) ?? null
  );
};

const normalizeWeight = (weight: string | undefined) => {
  if (!weight || weight === "normal") {
    return "400";
  }

  return weight === "bold" ? "700" : weight;
};
