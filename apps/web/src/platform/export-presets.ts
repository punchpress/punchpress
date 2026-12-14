import {
  exportDimensions,
  isExportSize,
  pixelDraft,
  type Size,
  type SizeDraft,
} from "./export-size";

export type SizePreset = number | Size | { percent: number };
const key = "punchpress.export.sizes";
const validPreset = (item: unknown): item is SizePreset => {
  if (typeof item === "number") return isExportSize(item);
  if (!item || typeof item !== "object") return false;
  if ("percent" in item)
    return (
      typeof item.percent === "number" &&
      Number.isFinite(item.percent) &&
      item.percent > 0
    );
  return (
    "width" in item &&
    "height" in item &&
    typeof item.width === "number" &&
    typeof item.height === "number" &&
    isExportSize(item.width) &&
    isExportSize(item.height)
  );
};
export const presetName = (preset: SizePreset) => {
  if (typeof preset === "number") return preset + " px longest edge";
  if ("percent" in preset) return preset.percent + "% scale";
  return preset.width + " × " + preset.height + " px";
};
export const readExportSizes = (): SizePreset[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(saved))
      return [
        ...new Map(
          saved.filter(validPreset).map((item) => [presetName(item), item])
        ).values(),
      ];
  } catch {
    return [1000, 2000];
  }
  return [1000, 2000];
};
export const saveExportSizes = (sizes: SizePreset[]) =>
  localStorage.setItem(key, JSON.stringify(sizes));

export const applyPreset = (source: Size, preset: SizePreset): SizeDraft => {
  if (typeof preset === "number")
    return {
      ...pixelDraft(exportDimensions(source, preset)),
      longestEdge: preset,
      last: source.width >= source.height ? "width" : "height",
    };
  if ("percent" in preset)
    return {
      width: String(preset.percent),
      height: String(preset.percent),
      unit: "%",
      last: "width",
      linked: true,
    };
  return pixelDraft(preset, false);
};
export const presetChoices = (draft: SizeDraft, size: Size): SizePreset[] => {
  if (!draft.linked) return [size];
  return [
    draft.unit === "%"
      ? { percent: Number(draft.width) }
      : Math.max(size.width, size.height),
    size,
  ];
};
