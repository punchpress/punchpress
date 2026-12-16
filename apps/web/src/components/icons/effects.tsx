import { glyph } from "./icon";

const disc = <circle cx="10" cy="10" r="7" />;
export const HardShadowIcon = glyph(
  <>
    {disc}
    <path fill="currentColor" d="M17 8a7 7 0 1 1-9 9 7 7 0 0 0 9-9Z" />
  </>
);
export const SoftShadowIcon = glyph(
  <>
    <circle cx="12" cy="9" r="7" />
    <path d="M5 16q7 6 14 0" opacity=".5" />
    <path d="M8 21q4 1.5 8 0" opacity=".28" />
  </>
);
export const RetroStackIcon = glyph(
  <>
    <circle cx="14" cy="9" r="6.5" />
    <path d="M5 9a8 8 0 0 0 11 9M2 12a9 9 0 0 0 11 10" />
  </>
);
export const GlowIcon = glyph(
  <>
    <circle cx="12" cy="12" r="5.5" />
    <path d="M12 2v1.5M12 22v-1.5M2 12h1.5M22 12h-1.5M5 5l1 1m13 13-1-1M5 19l1-1M19 5l-1 1" />
  </>
);
const topFace = <path d="M3 8 12 3l9 5-9 5Z" />;
export const ExtrudeIcon = glyph(
  <>
    {topFace}
    <path d="M3 8v8l9 5 9-5V8M12 13v8" />
  </>
);
export const BandedDepthIcon = glyph(
  <>
    {topFace}
    <path d="M3 8v8l9 5 9-5V8M12 13v8M3 12l9 5 9-5" />
  </>
);
