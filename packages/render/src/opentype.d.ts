declare module "opentype.js" {
  export interface OpenTypeFont {
    names: Record<string, { en?: string } | undefined>;
  }

  export function parse(buffer: ArrayBuffer): OpenTypeFont;

  const opentype: {
    parse: typeof parse;
  };

  export default opentype;
}
