import type { LocalFontDescriptor } from "@punchpress/punch-schema";

export type DocumentCommand =
  | "export"
  | "import-svg"
  | "new"
  | "open"
  | "open-folder"
  | "save"
  | "save-as"
  | "save-folder";

export const getDocumentCommandErrorTitle = (command: DocumentCommand) => {
  if (command === "open" || command === "open-folder") {
    return "Couldn't open file";
  }

  if (command === "import-svg") {
    return "Couldn't import SVG";
  }

  if (command === "new") {
    return "Couldn't create document";
  }

  if (
    command === "save" ||
    command === "save-as" ||
    command === "save-folder"
  ) {
    return "Couldn't save file";
  }

  if (command === "export") {
    return "Couldn't export SVG";
  }

  return "File action failed";
};

export const formatFontList = (fonts: LocalFontDescriptor[]) => {
  if (fonts.length === 1) {
    return fonts[0].fullName;
  }

  if (fonts.length === 2) {
    return `${fonts[0].fullName} and ${fonts[1].fullName}`;
  }

  return `${fonts[0].fullName}, ${fonts[1].fullName}, and ${fonts.length - 2} more`;
};
