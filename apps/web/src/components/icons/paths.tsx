import { glyph } from "./icon";

// Lines terminate at the outside edge of each hollow node.
function node(x: number, y: number) {
  return <rect height="5" rx="1.25" width="5" x={x - 2.5} y={y - 2.5} />;
}
export const PathIcon = glyph(
  <>
    <path d="M7 17.5C14 17.5 10 6.5 17 6.5" />
    {node(4.5, 17.5)}
    {node(19.5, 6.5)}
  </>
);
export const EditPathIcon = glyph(
  <>
    <path d="M2.5 18.5C10.5 18.5 4.5 5.5 12.5 5.5" />
    {node(15, 5.5)}
    <path d="m10.5 21 1.1-4.3 6.3-6.3a2.3 2.3 0 0 1 3.2 3.2l-6.3 6.3Z" />
  </>
);
export const AnchorIcon = glyph(
  <>
    <path d="M3 12h6m6 0h6M3 10v4m18-4v4M12 3v6m0 6v6" />
    <rect height="6" rx="1.5" width="6" x="9" y="9" />
  </>
);
export const CurveIcon = glyph(
  <>
    <path d="M2.5 6h7m5 0h7M4.5 15.5Q4.5 8.5 9.5 6M14.5 6Q19.5 8.5 19.5 15.5" />
    {node(12, 6)}
    {node(4.5, 18)}
    {node(19.5, 18)}
  </>
);
export const ShapesIcon = glyph(
  <path d="M12 2l5 8H7ZM3 14h7v7H3Zm18 3.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" />
);
export const UniteIcon = glyph(
  <path d="M5 3h7q2 0 2 2v4h5q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-5H5q-2 0-2-2V5q0-2 2-2Z" />
);
export const SubtractIcon = glyph(
  <path d="M5 3h8q2 0 2 2v4H9v6H5q-2 0-2-2V5q0-2 2-2ZM18 9h3v3m0 4v5h-5m-4 0H9v-3" />
);
export const IntersectIcon = glyph(
  <>
    <rect height="12" rx="2.5" width="12" x="3" y="3" />
    <rect height="12" rx="2.5" width="12" x="9" y="9" />
    <path
      d="M9 15v-3.5Q9 9 11.5 9H15v3.5q0 2.5-2.5 2.5Z"
      fill="currentColor"
      stroke="none"
    />
  </>
);
export const ExcludeIcon = glyph(
  <path d="M5 3h8q2 0 2 2v10H5q-2 0-2-2V5q0-2 2-2Zm4 6h10q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2Z" />
);
