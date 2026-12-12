declare module "opentype.js" {
  import type {
    OpenTypeBoundingBox,
    OpenTypeFont,
    OpenTypeGlyph,
    OpenTypeNames,
    OpenTypePath,
    OpenTypePathCommand,
  } from "./fonts/opentype-types";

  export type {
    OpenTypeBoundingBox,
    OpenTypeFont,
    OpenTypeGlyph,
    OpenTypeNames,
    OpenTypePath,
    OpenTypePathCommand,
  };

  export function parse(buffer: ArrayBuffer): OpenTypeFont;

  const opentype: {
    parse: typeof parse;
  };

  export default opentype;
}
