import type { LayerRowEntry } from "./layers-list-helpers";
export const LayerInsertion = ({
  rows,
  offsets,
  overIndex,
  position,
}: {
  rows: LayerRowEntry[];
  offsets: number[];
  overIndex: number;
  position: string;
}) => {
  if (position === "inside" || overIndex < 0 || overIndex >= rows.length)
    return null;
  const depth = rows[overIndex].depth;
  let boundary = overIndex;
  if (position === "below") {
    boundary++;
    while (boundary < rows.length && rows[boundary].depth > depth) boundary++;
  }
  return (
    <span
      aria-hidden="true"
      data-layer-insertion=""
      style={{
        top: Math.max(1, offsets[boundary]),
        insetInlineStart: `calc(18px + ${Math.min(depth, 5)} * var(--layer-indent))`,
      }}
    />
  );
};
