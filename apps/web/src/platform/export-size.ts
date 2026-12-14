export const MAX_EXPORT_EDGE = 16_384;
export type Axis = "width" | "height";
export type Size = Record<Axis, number>;
export type Unit = "px" | "%";
export interface SizeDraft extends Record<Axis, string> {
  linked: boolean;
  unit: Unit;
  last: Axis;
  longestEdge?: number;
  scale?: number;
}

export const isExportSize = (size: number) =>
  Number.isInteger(size) && size > 0 && size <= MAX_EXPORT_EDGE;

export const exportDimensions = (
  { width, height }: Size,
  longestEdge?: number
) => {
  const scale =
    longestEdge === undefined ? 1 : longestEdge / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

export const pixelDraft = (size: Size, linked = true): SizeDraft => ({
  width: String(size.width),
  height: String(size.height),
  unit: "px",
  linked,
  last: "width",
});

const scalePixels = (length: number, percent: number) =>
  percent > 0 ? Math.max(1, Math.round((length * percent) / 100)) : 0;

export const outputSize = (source: Size, draft: SizeDraft): Size | null => {
  const read = (axis: Axis) => {
    const value = draft[axis];
    if (draft.unit === "px") return /^\d+$/.test(value) ? Number(value) : 0;
    return /^(?:\d+\.?\d*|\.\d+)$/.test(value)
      ? scalePixels(source[axis], Number(value))
      : 0;
  };
  const width = read("width"),
    height = read("height");
  return isExportSize(width) && isExportSize(height) ? { width, height } : null;
};

export const editDimension = (
  source: Size,
  draft: SizeDraft,
  axis: Axis,
  value: string
): SizeDraft => {
  const other = axis === "width" ? "height" : "width";
  const next = {
    ...draft,
    longestEdge: undefined,
    scale: undefined,
    [axis]: value,
    last: axis,
  };
  if (draft.linked && Number(value) > 0 && Number.isFinite(Number(value))) {
    next[other] =
      draft.unit === "%"
        ? value
        : String(
            Math.max(
              1,
              Math.round((Number(value) * source[other]) / source[axis])
            )
          );
  }
  return next;
};

export const toggleProportions = (
  source: Size,
  draft: SizeDraft
): SizeDraft => {
  if (draft.linked)
    return {
      ...draft,
      linked: false,
      longestEdge: undefined,
      scale: undefined,
    };
  return editDimension(
    source,
    { ...draft, linked: true },
    draft.last,
    draft[draft.last]
  );
};

export const switchUnits = (
  source: Size,
  draft: SizeDraft,
  unit: Unit
): SizeDraft => {
  const size = outputSize(source, draft);
  if (!size || draft.unit === unit) return draft;
  if (unit === "px")
    return {
      ...pixelDraft(size, draft.linked),
      last: draft.last,
      scale: draft.linked ? Number(draft.width) : undefined,
    };
  const percent = (axis: Axis) =>
    String(Number(((size[axis] * 100) / source[axis]).toFixed(6)));
  const scale = draft.scale ? String(draft.scale) : percent(draft.last);
  return {
    ...draft,
    longestEdge: undefined,
    scale: undefined,
    unit,
    width: draft.linked ? scale : percent("width"),
    height: draft.linked ? scale : percent("height"),
  };
};
