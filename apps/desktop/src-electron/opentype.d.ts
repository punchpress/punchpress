declare module "opentype.js" {
  interface FontNameRecord {
    [language: string]: string;
  }

  interface FontNames {
    fontFamily?: FontNameRecord;
    fontSubfamily?: FontNameRecord;
    fullName?: FontNameRecord;
    postScriptName?: FontNameRecord;
  }

  interface ParsedFont {
    names: FontNames;
  }

  const opentype: {
    parse: (buffer: ArrayBuffer) => ParsedFont;
  };

  export default opentype;
}
