import type { LayerRowEntry } from "./layers-list-helpers";
export const LayerInsertion = ({
  rows,
  offsets,
  overId,
  position,
}: {
  rows: LayerRowEntry[];
  offsets: number[];
  overId: string;
  position: string;
}) => {
  if (position === "inside") return null;
  const index = rows.findIndex((row) => row.nodeId === overId);
  if (index < 0) return null;
  const depth = rows[index].depth;
  let boundary = index;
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
