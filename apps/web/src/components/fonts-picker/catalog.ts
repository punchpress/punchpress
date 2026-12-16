import {
  getFontFaceKey,
  getLocalFontSearchText,
  type LocalFontOption,
} from "@punchpress/punch-schema";

export const categories = [
  "All styles",
  "Light",
  "Regular",
  "Medium",
  "Bold",
  "Heavy",
  "Italic",
  "Condensed",
  "Extended",
  "Multiple styles",
];

export const indexFonts = (fonts: LocalFontOption[]) => {
  const families = new Map<string, LocalFontOption[]>();
  const rows = fonts.map((font) => {
    const family = families.get(font.family) ?? [];
    family.push(font);
    families.set(font.family, family);
    const search = getLocalFontSearchText(font);
    const key = getFontFaceKey({
      ...font,
      style: font.style.replace(/(italic|oblique)$/i, " $1"),
    });
    return {
      font,
      search,
      weight: Number(key.weight),
      italic: key.style === "italic",
      family,
    };
  });
  return {
    families,
    rows,
    byId: new Map(rows.map((row) => [row.font.id, row])),
  };
};

export const filterFonts = (
  index: ReturnType<typeof indexFonts>,
  options: {
    ids?: string[];
    query: string;
    category: string;
    family: string;
    group: boolean;
    current?: string;
  }
) => {
  const { ids, query, category, family, current, group } = options;
  const words = query.toLowerCase().trim().split(/\s+/);
  const candidates = ids
    ? ids.flatMap((id) => index.byId.get(id) ?? [])
    : index.rows;
  const filtered = candidates.filter((row) => {
    if (family && family !== row.font.family) return false;
    if (!words.every((word) => row.search.includes(word))) return false;
    switch (category) {
      case "Light":
        return row.weight < 400;
      case "Regular":
        return /^(regular|normal|book|roman|plain)$/i.test(row.font.style);
      case "Medium":
        return row.weight === 500 || row.weight === 600;
      case "Bold":
        return row.weight === 700;
      case "Heavy":
        return row.weight > 700;
      case "Italic":
        return row.italic;
      case "Condensed":
        return /condensed|narrow|compressed/.test(row.search);
      case "Extended":
        return /expanded|extended|wide/.test(row.search);
      case "Multiple styles":
        return row.family.length > 1;
      default:
        return true;
    }
  });
  if (family)
    return filtered.sort(
      (left, right) =>
        left.weight - right.weight ||
        Number(left.italic) - Number(right.italic) ||
        left.font.style.localeCompare(right.font.style)
    );
  if (
    !group ||
    ids ||
    (category !== "All styles" && category !== "Multiple styles")
  )
    return filtered;
  const heads = new Map<string, (typeof filtered)[number]>();
  for (const row of filtered) {
    const head = heads.get(row.font.family);
    if (
      !head ||
      row.font.id === current ||
      (head.font.id !== current &&
        /^(regular|roman|book)$/i.test(row.font.style))
    )
      heads.set(row.font.family, row);
  }
  if (query.trim())
    return filtered.filter(
      (row) =>
        !matchesFamily(row.font.family, query) ||
        heads.get(row.font.family) === row
    );
  return [...heads.values()];
};

export const matchesFamily = (family: string, query: string) =>
  family.toLowerCase().includes(query.trim().toLowerCase());
