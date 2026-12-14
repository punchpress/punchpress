import {
  editDimension,
  exportDimensions,
  outputSize,
  pixelDraft,
  type Size,
  type SizeDraft,
} from "./export-size";
import type { SaveFormat } from "./save-file-as";

export interface ExportSource {
  ids: string[];
  name: string;
  hasBackground: boolean;
  size?: Size;
}

export interface ExportRow {
  id: number;
  draft?: SizeDraft;
  suffix: string;
}

export interface ExportSettings {
  format: SaveFormat;
  quality: number;
  transparent: boolean;
  dpi: string;
  resampling: "auto" | "smooth" | "pixelated";
  colorSpace: "srgb" | "display-p3";
}
export const defaultSettings: ExportSettings = {
  format: "png",
  quality: 85,
  transparent: false,
  dpi: "72",
  resampling: "auto",
  colorSpace: "srgb",
};
export const originalRow: ExportRow = { id: 1, suffix: "" };
export const validDpi = (dpi: string) =>
  /^\d+$/.test(dpi) && Number(dpi) > 0 && Number(dpi) <= 65535;
export const draftFor = (row: ExportRow, source: Size) => {
  const draft = row.draft;
  if (!draft) return pixelDraft(exportDimensions(source));
  if (draft.scale) {
    return {
      ...draft,
      width: String(
        Math.max(1, Math.round((source.width * draft.scale) / 100))
      ),
      height: String(
        Math.max(1, Math.round((source.height * draft.scale) / 100))
      ),
    };
  }
  if (draft.longestEdge)
    return {
      ...pixelDraft(exportDimensions(source, draft.longestEdge)),
      last:
        source.width >= source.height
          ? ("width" as const)
          : ("height" as const),
      longestEdge: draft.longestEdge,
    };
  if (!draft.linked || draft.unit === "%") return draft;
  return editDimension(source, draft, draft.last, draft[draft.last]);
};

const clean = (name: string) =>
  name
    .normalize("NFC")
    .replaceAll(/[\\/:*?"<>|]/g, "-")
    .split("")
    .filter((c) => c.charCodeAt(0) >= 32)
    .join("")
    .trim()
    .replace(/[. ]+$/, "");
const safeName = (name: string) => {
  const base = clean(name) || "Export";
  return /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(base)
    ? "_" + base
    : base;
};
const uniqueName = (names: Set<string>, name: string) => {
  let next = name;
  let i = 2;
  while (names.has(next.toLowerCase())) {
    next = name + " (" + i + ")";
    i += 1;
  }
  names.add(next.toLowerCase());
  return next;
};
export interface ExportJob extends Size {
  source: ExportSource;
  rowId: number;
  fileName: string;
}
export const planExports = (
  sources: ExportSource[],
  reference: Size,
  rows: ExportRow[],
  format: SaveFormat
) => {
  const names = new Set<string>();
  const jobs: ExportJob[] = [];
  for (const source of sources) {
    const size = source.size ?? reference;
    for (const row of format === "svg" ? [originalRow] : rows) {
      const target =
        format === "svg"
          ? exportDimensions(size)
          : outputSize(size, draftFor(row, size));
      if (!target) return null;
      const baseName = uniqueName(
        names,
        safeName((source.size ? source.name : "Selection") + row.suffix)
      );
      jobs.push({
        source,
        rowId: row.id,
        fileName: baseName + "." + format,
        ...target,
      });
    }
  }
  return jobs;
};

export const formatBytes = (n: number) =>
  n >= 1_000_000
    ? (n / 1_000_000).toFixed(1) + " MB"
    : Math.max(1, Math.round(n / 1000)) + " KB";
export const dimensionLabel = (size: Size) =>
  size.width + " × " + size.height + " px";
