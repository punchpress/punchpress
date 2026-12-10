export interface LocalFontDescriptor {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
}

export interface LocalFontOption extends LocalFontDescriptor {
  id: string;
}

export type LocalFontCatalogState =
  | "action-required"
  | "error"
  | "loading"
  | "permission-denied"
  | "ready"
  | "unsupported";

export interface LocalFontCatalogResult {
  error: string;
  fonts: LocalFontOption[];
  state: LocalFontCatalogState;
}

export const DEFAULT_LOCAL_FONT: LocalFontDescriptor = {
  family: "Source Sans Pro",
  fullName: "Source Sans Pro",
  postscriptName: "SourceSansPro-Regular",
  style: "Regular",
};

const normalizePart = (value: string) => {
  return value.trim().replace(/\s+/g, " ");
};

export const getLocalFontId = (font: Partial<LocalFontDescriptor>) => {
  return (font.postscriptName || "").trim().toLowerCase();
};

export const createLocalFontOption = (
  font: Partial<LocalFontDescriptor> | null | undefined
): LocalFontOption => {
  const family = normalizePart(font?.family || DEFAULT_LOCAL_FONT.family);
  const fullName = normalizePart(font?.fullName || family);
  const postscriptName = normalizePart(font?.postscriptName || fullName);
  const style = normalizePart(font?.style || DEFAULT_LOCAL_FONT.style);

  return {
    family,
    fullName,
    id: getLocalFontId({
      family,
      fullName,
      postscriptName,
      style,
    }),
    postscriptName,
    style,
  };
};

export const createLocalFontDescriptor = (
  font: Partial<LocalFontDescriptor> | null | undefined
): LocalFontDescriptor => {
  const option = createLocalFontOption(font);

  return {
    family: option.family,
    fullName: option.fullName,
    postscriptName: option.postscriptName,
    style: option.style,
  };
};

export interface FontFaceInput {
  family: string;
  style?: string;
  weight?: string;
}

const WEIGHT_NAMES: Record<string, string> = {
  "100": "Thin",
  "200": "ExtraLight",
  "300": "Light",
  "500": "Medium",
  "600": "SemiBold",
  "700": "Bold",
  "800": "ExtraBold",
  "900": "Black",
  bold: "Bold",
};

// A font named by CSS family, weight, and style (a host's `@font-face`
// list, or a font option set by family). Both resolve to the same id.
export const createFontFaceDescriptor = (
  face: FontFaceInput
): LocalFontDescriptor => {
  const family = normalizePart(face.family);
  const style =
    [
      WEIGHT_NAMES[face.weight?.trim().toLowerCase() ?? ""],
      face.style === "italic" ? "Italic" : null,
    ]
      .filter(Boolean)
      .join(" ") || "Regular";

  return {
    family,
    fullName: `${family} ${style}`,
    postscriptName: `${family}-${style}`.replace(/\s+/g, ""),
    style,
  };
};

export const areLocalFontsEqual = (
  left: Partial<LocalFontDescriptor> | null | undefined,
  right: Partial<LocalFontDescriptor> | null | undefined
) => {
  return (
    getLocalFontId(left || DEFAULT_LOCAL_FONT) ===
    getLocalFontId(right || DEFAULT_LOCAL_FONT)
  );
};

export const getLocalFontLabel = (
  font: Partial<LocalFontDescriptor> | null | undefined
) => {
  return createLocalFontOption(font).fullName;
};

export const getLocalFontSearchText = (
  font: Partial<LocalFontDescriptor> | null | undefined
) => {
  const option = createLocalFontOption(font);

  return [option.family, option.fullName, option.postscriptName, option.style]
    .join(" ")
    .toLowerCase();
};
