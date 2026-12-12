export type CharacterStyle = {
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

/**
 * Keeps per-character styles attached to their characters when text changes:
 * styles before and after the edited span stay put, inserted characters
 * start unstyled.
 */
export const remapCharacterStyles = (
  styles: readonly CharacterStyle[] | undefined,
  previousText: string,
  nextText: string
) => {
  if (!styles?.length) {
    return styles;
  }

  const previous = [...previousText];
  const next = [...nextText];
  let prefix = 0;

  while (
    prefix < previous.length &&
    prefix < next.length &&
    previous[prefix] === next[prefix]
  ) {
    prefix += 1;
  }

  let suffix = 0;

  while (
    suffix < previous.length - prefix &&
    suffix < next.length - prefix &&
    previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const remapped = [
    ...styles.slice(0, prefix),
    ...Array.from({ length: next.length - prefix - suffix }, () => ({})),
    ...styles.slice(previous.length - suffix, previous.length),
  ];

  return normalizeCharacterStyles(remapped, next.length);
};

/**
 * Kerning at a caret adjusts the gap before it; across a selection it
 * adjusts every gap inside the selection, like Photoshop.
 */
export const getKerningIndexes = (text: string, range: CharacterRange) => {
  const length = [...text].length;
  const start = Math.min(range.start, range.end);
  const end = Math.max(range.start, range.end);

  if (start === end) {
    return start > 0 && start < length ? [start - 1] : [];
  }

  return Array.from({ length: Math.min(end, length) - start }, (_, index) => {
    return start + index;
  }).filter((index) => index < length - 1);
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
  key: keyof CharacterStyle,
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

// Drops zero values and trailing empty entries; no styles means undefined.
const normalizeCharacterStyles = (
  styles: readonly CharacterStyle[],
  length: number
) => {
  const normalized = styles.slice(0, length).map((style) => {
    const next: CharacterStyle = {};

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
