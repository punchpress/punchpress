import { glyph } from "../icons/icon";

const wash = "var(--tool-glyph-wash,none)";
// Draw around the stem so the two shoulders stay symmetric when tilted.
const cursor = (fill: string) => (
  <path
    d="M10.6 3.2Q12 .6 13.4 3.2L19.3 14Q20.3 16 18.1 15.8L13.45 15.3V20.3Q13.45 21.5 12.25 21.5H11.75Q10.55 21.5 10.55 20.3V15.3L5.9 15.8Q3.7 16 4.7 14Z"
    fill={fill}
    transform="translate(0 -0.4) rotate(-23 12 12)"
  />
);
const lassoTail = (
  <path d="M6 13c-3 0-3 5 .3 5 4.6 0 1.6-6-1.3-4.7M8 17q3 5 9 3" />
);

export const PointerIcon = glyph(cursor("currentColor"));
export const NodeIcon = glyph(cursor(wash));
export const HandIcon = glyph(
  <path
    d="M6.2 12.8V6.6a1.75 1.75 0 0 1 3.5 0v3.6-6a1.75 1.75 0 0 1 3.5 0v6-5a1.75 1.75 0 0 1 3.5 0v5.9-3.2a1.75 1.75 0 0 1 3.5 0v5.3q0 8.3-7.7 8.3c-3.2 0-5-1-6.8-3.4l-3.2-4.6C1 11.2 3.4 9.4 5 11.3Z"
    fill={wash}
  />
);
export const MarqueeIcon = glyph(
  <rect
    height="16"
    rx="4"
    strokeDasharray="3.9 3.99"
    strokeDashoffset="1.95"
    width="19"
    x="2.5"
    y="4"
  />
);
export const EllipseMarqueeIcon = glyph(
  <circle cx="12" cy="12" r="9" strokeDasharray="3.6 3.47" />
);
export const LassoIcon = glyph(
  <>
    <path d="M4 14C-3 6 16 0 20.7 9c2.2 5-5.3 8-11.7 7" />
    {lassoTail}
  </>
);
export const PolygonLassoIcon = glyph(
  <>
    <path d="m4 14-1.5-4.5Q2 8 3.5 7.4l9-4q1.5-.7 2.6.6l5 6.2q1.6 2-1 2.9L9 16" />
    {lassoTail}
  </>
);
export const MagnetIcon = glyph(
  <>
    <path d="M4 9h5v5a3 3 0 0 0 6 0V9h5v5a8 8 0 0 1-16 0Z" fill={wash} />
    <path d="M4 9V5q0-1.5 1.5-1.5h2Q9 3.5 9 5v4m6 0V5q0-1.5 1.5-1.5h2Q20 3.5 20 5v4" />
  </>
);
export const QuickSelectionIcon = glyph(
  <>
    <path
      d="M8.5 8.5C.7 8.5.7 21 9 21q6.5 0 6.5-6"
      strokeDasharray="2.25 3.2"
    />
    <path
      d="m9 11 8-8a2.65 2.65 0 0 1 3.8 3.7l-8.2 8.2-4.9 1.2ZM14 6l4 4"
      fill={wash}
    />
  </>
);
export const WandIcon = glyph(
  <>
    <path
      d="M3.2 17.6 15 5.8a2.2 2.2 0 0 1 3.1 3.1L6.3 20.7a2.2 2.2 0 0 1-3.1-3.1ZM12 9l3 3"
      fill={wash}
    />
    <path d="M6 3v5M3.5 5.5h5M18 15v5m-2.5-2.5h5" />
  </>
);
export const PenIcon = glyph(
  <>
    <path
      d="M3.3 19.7 5.7 9.5q.35-1.6 2-2L14 6l4 4-1.5 6.3q-.4 1.65-2 2L4.3 20.7q-1.35.3-1-1Z"
      fill={wash}
    />
    <path d="m4 20 6-6m3-9 2-2q1.3-1.3 2.6 0L21 6.4q1.3 1.3 0 2.6l-2 2Z" />
    <circle cx="11.5" cy="12.5" r="2" />
  </>
);
export const TextIcon = glyph(
  <path
    d="M3.7 8V7q0-3 3-3h10.6q3 0 3 3v1M12 4v16m-3.6 0h7.2"
    strokeWidth={2.25}
  />
);
export const RectangleIcon = glyph(
  <rect fill={wash} height="16" rx="4" width="18" x="3" y="4" />
);
export const EllipseIcon = glyph(<circle cx="12" cy="12" fill={wash} r="9" />);
export const StarIcon = glyph(
  <path
    d="M10.5 3.6Q12 .8 13.5 3.6l2.2 4.2 4.5.8q3.1.6.9 2.9l-3.2 3.3.6 4.6q.4 3-2.4 1.6L12 19l-4.1 2q-2.8 1.4-2.4-1.6l.6-4.6-3.2-3.3q-2.2-2.3.9-2.9l4.5-.8Z"
    fill={wash}
  />
);
export const BrushIcon = glyph(
  <>
    <path
      d="M8 13C10.5 9 15.1 4.8 18.4 3c2.2-1.2 3.8.4 2.6 2.6C19.2 9 15 13.5 11 16Z"
      fill={wash}
    />
    <path
      d="m11 9.2 3.8 3.8M8 13c-2.4 0-3.7 1.7-4.1 4.1Q3.6 19.3 2.5 21c4.5.4 8.3-.8 8.5-5"
      fill={wash}
    />
  </>
);
export const EraserIcon = glyph(
  <>
    <path d="m7 9 5.5-5.5q2-2 4 0l4 4q2 2 0 4L15 17Z" fill={wash} />
    <path d="M7 9l-3.6 3.6q-2 2 0 4l3.6 3.6q.8.8 2 .8h2l4-4M10 21h11" />
  </>
);
export const ArtboardIcon = glyph(
  <path d="M6.5 3v18M17.5 3v18M3 6.5h18M3 17.5h18" />
);
export const CommentIcon = glyph(
  <>
    <path
      d="M21.5 11.5c0 5-4.1 8.5-9.5 8.5q-2 0-4-.8l-3.7 1.4q-1.6.6-1.1-1l1-3A8 8 0 0 1 2.5 11.5C2.5 6.5 6.6 3 12 3s9.5 3.5 9.5 8.5Z"
      fill={wash}
    />
    <path d="M8 10h8m-8 3.5h4.5" />
  </>
);
