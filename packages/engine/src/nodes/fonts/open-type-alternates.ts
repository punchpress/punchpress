import type { OpenTypeFont, OpenTypeGlyph } from "./opentype-types";

interface Subtable {
  coverage?: {
    glyphs?: number[];
    ranges?: { start: number; end: number; index: number }[];
  };
  deltaGlyphId?: number;
  substitute?: number[];
  alternateSets?: number[][];
}
export interface Substitutions {
  features: { tag: string; feature: { lookupListIndexes: number[] } }[];
  lookups: { lookupType: number; subtables: Subtable[] }[];
}

const cache = new WeakMap<
  OpenTypeFont,
  Map<number, ReturnType<typeof findAlternates>>
>();

export const getAlternates = (font: OpenTypeFont, character: string) => {
  const base = font.charToGlyph(character);
  let byGlyph = cache.get(font);
  if (!byGlyph) {
    byGlyph = new Map();
    cache.set(font, byGlyph);
  }
  const existing = byGlyph.get(base.index);
  if (existing) return existing;
  const choices = findAlternates(font, base);
  byGlyph.set(base.index, choices);
  return choices;
};

const findAlternates = (font: OpenTypeFont, base: OpenTypeGlyph) => {
  const choices: { key: string; tag: string; glyph: OpenTypeGlyph }[] = [];
  const gsub = font.tables?.gsub;
  if (!gsub || !base.index) return choices;
  const seen = new Set([base.index]);
  for (const { tag, feature } of gsub.features) {
    if (
      !/^(?:ss\d\d|cv\d\d|salt|aalt|swsh|cswh|titl|smcp|c2sc|lnum|onum|pnum|tnum|zero|sups|subs|numr|dnom|case|ordn|sinf|unic|hist|falt|ornm)$/.test(
        tag
      )
    )
      continue;
    for (const lookupIndex of feature.lookupListIndexes) {
      const lookup = gsub.lookups[lookupIndex];
      if (!lookup || ![1, 3].includes(lookup.lookupType)) continue;
      for (const table of lookup.subtables) {
        for (const id of substitutes(table, base.index)) {
          if (!id || seen.has(id) || !font.glyphs || id >= font.glyphs.length)
            continue;
          seen.add(id);
          choices.push({
            key: tag + "-" + id,
            tag,
            glyph: font.glyphs.get(id),
          });
        }
      }
    }
  }
  return choices;
};

const substitutes = (table: Subtable, id: number) => {
  const range = table.coverage?.ranges?.find(
    (item) => id >= item.start && id <= item.end
  );
  const index = range
    ? range.index + id - range.start
    : (table.coverage?.glyphs?.indexOf(id) ?? -1);
  if (index < 0) return [];
  if (table.deltaGlyphId !== undefined)
    return [(id + table.deltaGlyphId) & 65535];
  return table.alternateSets?.[index] ?? [table.substitute?.[index]];
};
