export type CharacterStyle = {
  alternate?: string;
  baselineShift?: number;
  kerning?: number;
};

type CharacterRange = { end: number; start: number };

const EM_UNITS = 1000;

interface TextStyleNodeLike {
  characterStyles?: readonly CharacterStyle[];
  fontSize: number;
  text?: string;
}

export const getCharacterKerningPx = (
  node: TextStyleNodeLike,
  index: number
) => {
  return (
    ((node.characterStyles?.[index]?.kerning ?? 0) / EM_UNITS) * node.fontSize
  );
};

export const getCharacterBaselineShiftPx = (
  node: TextStyleNodeLike,
  index: number
) => {
  return (
    ((node.characterStyles?.[index]?.baselineShift ?? 0) / EM_UNITS) *
    node.fontSize
  );
};

export const remapCharacterStyles = (
  styles: readonly CharacterStyle[] | undefined,
  previousText: string,
  nextText: string,
  edit?: { caret: number; start: number }
) => {
  if (!styles?.length) {
    return undefined;
  }

  const previous = [...previousText];
  const next = [...nextText];
  const tail = edit ? next.length - edit.caret : next.length;
  const prefixLimit = edit
    ? Math.min(edit.start, edit.caret, previous.length - tail)
    : Math.min(previous.length, next.length);
  let prefix = 0;

  while (prefix < prefixLimit && previous[prefix] === next[prefix]) {
    prefix += 1;
  }

  let suffix = 0;

  while (
    suffix < tail &&
    suffix < previous.length - prefix &&
    suffix < next.length - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const remapped = [
    ...Array.from({ length: prefix }, (_, i) => styles[i] ?? {}),
    ...Array.from({ length: next.length - prefix - suffix }, () => ({})),
    ...styles.slice(previous.length - suffix, previous.length),
  ];

  return normalizeCharacterStyles(remapped, next.length);
};

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export const getGraphemeEnds = (text: string) => {
  const ends: number[] = [];
  let offset = 0;
  for (const { segment } of graphemes.segment(text)) {
    offset += [...segment].length;
    ends.push(offset);
  }
  return ends;
};

export const getKerningIndexes = (text: string, range: CharacterRange) => {
  const start = Math.min(range.start, range.end);
  const end = Math.max(range.start, range.end);
  return getGraphemeEnds(text)
    .slice(0, -1)
    .filter((gap) =>
      start === end ? gap === start : gap > start && gap <= end
    )
    .map((gap) => gap - 1);
};

export const getSelectedCharacterIndexes = (
  text: string,
  range: CharacterRange
) => {
  const length = [...text].length;
  const start = Math.min(range.start, range.end);
  const end = Math.min(Math.max(range.start, range.end), length);

  return Array.from({ length: Math.max(end - start, 0) }, (_, index) => {
    return start + index;
  });
};

export const updateCharacterStyles = (
  node: { characterStyles?: readonly CharacterStyle[]; text: string },
  indexes: readonly number[],
  key: "kerning" | "baselineShift",
  update: (value: number) => number
) => {
  const length = [...node.text].length;
  const styles: CharacterStyle[] = Array.from({ length }, (_, index) => ({
    ...node.characterStyles?.[index],
  }));

  for (const index of indexes) {
    const style = styles[index];

    if (style) {
      style[key] = update(style[key] ?? 0);
    }
  }

  return normalizeCharacterStyles(styles, length);
};

export const normalizeCharacterStyles = (
  styles: readonly CharacterStyle[],
  length: number
) => {
  const normalized = styles.slice(0, length).map((style) => {
    const next: CharacterStyle = {};

    if (style?.alternate) next.alternate = style.alternate;
    if (style?.kerning) {
      next.kerning = style.kerning;
    }
    if (style?.baselineShift) {
      next.baselineShift = style.baselineShift;
    }

    return next;
  });

  while (
    normalized.length > 0 &&
    Object.keys(normalized.at(-1) ?? {}).length === 0
  ) {
    normalized.pop();
  }

  return normalized.length > 0 ? normalized : undefined;
};
