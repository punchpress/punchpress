import { createLocalFontDescriptor } from "@punchpress/punch-schema";
import type { FontRefInput } from "./op-schema";
import { AgentOpError } from "./working-copy";

export interface AgentFont {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
}

// Fonts resolve to exactly one face the host can supply; nothing is
// substituted (brief: missing fonts are flagged, never swapped).
export const resolveFont = (fonts: readonly AgentFont[], ref: FontRefInput) => {
  const matches =
    "postscriptName" in ref
      ? fonts.filter(
          (font) =>
            font.postscriptName.toLowerCase() ===
            ref.postscriptName.toLowerCase()
        )
      : fonts.filter(
          (font) =>
            font.family.toLowerCase() === ref.family.toLowerCase() &&
            font.style.toLowerCase() === (ref.style ?? "Regular").toLowerCase()
        );

  if (matches.length === 1) {
    return createLocalFontDescriptor(matches[0]);
  }

  const wanted = "postscriptName" in ref ? ref.postscriptName : ref.family;
  const near = suggest(fonts, wanted);

  throw new AgentOpError(
    matches.length > 1
      ? `Font ${JSON.stringify(ref)} matches ${matches.length} faces; pass postscriptName: ${matches.map((font) => font.postscriptName).join(", ")}.`
      : `No font ${JSON.stringify(ref)}. Nearest: ${near.join("; ") || "none"}. See list_fonts.`
  );
};

const suggest = (fonts: readonly AgentFont[], wanted: string) => {
  const needle = wanted.toLowerCase().replace(/[^a-z0-9]/g, "");

  return fonts
    .filter((font) => {
      const family = font.family.toLowerCase().replace(/[^a-z0-9]/g, "");
      return family.includes(needle.slice(0, 4)) || needle.includes(family);
    })
    .slice(0, 3)
    .map((font) => `${font.family} ${font.style}`);
};
