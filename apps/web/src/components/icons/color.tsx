import { glyph } from "./icon";
export const DefaultColorsIcon = glyph(
  <>
    <rect
      x="9"
      y="9"
      width="12"
      height="12"
      rx="2"
      fill="white"
      stroke="#888"
    />
    <rect
      x="3"
      y="3"
      width="12"
      height="12"
      rx="2"
      fill="black"
      stroke="#888"
    />
  </>
);
const region = (
  <path d="M3 5q0-2 2-2h8l-3 7 4 4-3 7H5q-2 0-2-2Z" fill="currentColor" />
);
const adjacent = "M17 3h2q2 0 2 2v14q0 2-2 2h-4l3-8-4-4Z";
export const LocalFillIcon = glyph(
  <>
    {region}
    <path d={adjacent} />
  </>
);
export const GlobalFillIcon = glyph(
  <>
    {region}
    <path d={adjacent} fill="currentColor" />
  </>
);
export const ContrastIcon = glyph(
  <>
    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z" />
    <path fill="currentColor" stroke="none" d="M12 6a6 6 0 0 0 0 12Z" />
  </>
);
export const LevelsIcon = glyph(
  <path d="M3 20V4m0 16h18M7 16v-5m4 5V5m4 11V9m4 7v-3" />
);
export const InvertIcon = glyph(
  <>
    <circle cx="12" cy="12" r="9" />
    <path
      fill="currentColor"
      stroke="none"
      fillRule="evenodd"
      d="M12 3a9 9 0 0 0 0 18ZM16.5 12a4.5 4.5 0 1 0-9 0 4.5 4.5 0 1 0 9 0"
    />
  </>
);
export const PaletteIcon = glyph(
  <path d="M21.5 11c0 6-7.5 1-7.5 5 0 2 2 5-2.5 5a9 9 0 0 1-9-9c0-12 19-13 19-1ZM7 12v.2M10 7.5v.2M15 8v.2" />
);
export const SwatchesIcon = glyph(
  <path d="M3 17V5q0-2 2-2h4q2 0 2 2v12a4 4 0 0 1-8 0Zm8-8 4-4 5 5-10 10m6-5h5v4q0 2-2 2H7m0-4v.2" />
);
export const PipetteIcon = glyph(
  <path d="M10 6l8 8M12 8l-8.2 8.2L3 21l4.8-.8L16 12m-4-4 4.5-4.5a2.83 2.83 0 0 1 4 4L16 12" />
);
export const BucketIcon = glyph(
  <path d="M3 12l8-8 9 9-8 8q-1 1-2 0l-7-7q-1-1 0-2ZM4 13h15M6 2l6 7m9 8q-3 4 0 4t0-4Z" />
);
export const EffectsIcon = glyph(
  <path d="M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM18 2v6m-3-3h6m-2 12v4m-2-2h4" />
);
export const BoltIcon = glyph(
  <path d="M13 2 4 13q-1 1.4 1 1.4h6L10 22l10-12q.7-1-.6-1H13Z" />
);
