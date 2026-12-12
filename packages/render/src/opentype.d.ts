declare module "opentype.js" {
  export interface OpenTypeBoundingBox {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
  }

  export type OpenTypePathCommand =
    | { type: "M"; x: number; y: number }
    | { type: "L"; x: number; y: number }
    | {
        type: "C";
        x: number;
        x1: number;
        x2: number;
        y: number;
        y1: number;
        y2: number;
      }
    | { type: "Q"; x: number; x1: number; y: number; y1: number }
    | { type: "Z" };

  export interface OpenTypePath {
    commands: OpenTypePathCommand[];
    getBoundingBox(): OpenTypeBoundingBox;
    toPathData(decimalPlaces?: number): string;
  }

  export interface OpenTypeGlyph {
    advanceWidth: number;
    getPath(x: number, y: number, fontSize: number): OpenTypePath;
    index: number;
    name: string;
    unicode?: number;
  }

  export interface OpenTypeNames {
    fontFamily?: Record<string, string>;
    fontSubfamily?: Record<string, string>;
    fullName?: Record<string, string>;
    postScriptName?: Record<string, string>;
    [key: string]: Record<string, string> | undefined;
  }

  export interface OpenTypeFont {
    ascender: number;
    charToGlyph(character: string): OpenTypeGlyph;
    descender: number;
    getKerningValue(
      leftGlyph: OpenTypeGlyph,
      rightGlyph: OpenTypeGlyph
    ): number;
    names: OpenTypeNames;
    unitsPerEm: number;
  }

  export function parse(buffer: ArrayBuffer): OpenTypeFont;

  const opentype: {
    parse: typeof parse;
  };

  export default opentype;
}
