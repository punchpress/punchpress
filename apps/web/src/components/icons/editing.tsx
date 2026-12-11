import { glyph } from "./icon";
export const PlusIcon = glyph(<path d="M4 12h16M12 4v16" />);
export const MinusIcon = glyph(<path d="M4 12h16" />);
export const CloseIcon = glyph(<path d="M5 5l14 14M5 19 19 5" />);
export const CheckIcon = glyph(<path d="M3.5 12.5 9 18 20.5 6" />);
export const ResolvedIcon = glyph(<path d="m2 10 4 4 8-9M10 15l4 4 8-9" />);
export const UndoIcon = glyph(<path d="M8 5 3 10l5 5M3 10h10q8 0 8 8" />);
export const RedoIcon = glyph(<path d="M16 5l5 5-5 5m5-5H11q-8 0-8 8" />);
export const RefreshIcon = glyph(
  <path d="M21 9A9 9 0 0 0 4 8M21 4v5h-5M3 15a9 9 0 0 0 17 1M3 20v-5h5" />
);
export const ResetIcon = glyph(<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6" />);
export const DuplicateIcon = glyph(
  <path d="M7 15H6q-3 0-3-3V6q0-3 3-3h6q3 0 3 3v1m-3 2h6q3 0 3 3v6q0 3-3 3h-6q-3 0-3-3v-6q0-3 3-3Z" />
);
export const DeleteIcon = glyph(
  <path d="M3 6h18M9 6V5q0-2 2-2h2q2 0 2 2v1M5 6l1 12q.3 3 3.6 3h4.8q3.3 0 3.6-3l1-12m-9 5v5m4-5v5" />
);
export const EditIcon = glyph(
  <path d="M3 21l1-5L16 4q2-2 4 0t0 4L8 20Zm10-14 4 4" />
);
export const GripIcon = glyph(
  <path
    d="M9 5v.2M15 5v.2M9 12v.2M15 12v.2M9 19v.2M15 19v.2"
    strokeWidth={3.6}
  />
);
const links =
  "M9.5 7.8H6.7a4.2 4.2 0 0 0 0 8.4h2.8m5 0h2.8a4.2 4.2 0 0 0 0-8.4h-2.8";
export const LinkIcon = glyph(
  <g transform="rotate(-42 12 12)">
    <path d={links} />
    <path d="M8 12h8" />
  </g>
);
export const UnlinkIcon = glyph(
  <g transform="rotate(-42 12 12)">
    <path d={links} />
    <path d="M12 4v4m0 8v4" />
  </g>
);
export const SwapIcon = glyph(<path d="M3 8h18l-4-4m4 12H3l4 4" />);
export const SettingsIcon = glyph(
  <path d="M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
);
