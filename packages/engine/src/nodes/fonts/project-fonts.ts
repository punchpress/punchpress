import {
  createLocalFontDescriptor,
  detectStandaloneFontExtension,
  getLocalFontId,
  type LocalFontDescriptor,
} from "@punchpress/punch-schema";
import opentype from "opentype.js";

export interface ProjectFontInput {
  bytes: ArrayBuffer | Uint8Array;
  fileName?: string;
  relativePath?: string;
}

export interface ProjectFontEntry {
  bytes: ArrayBuffer;
  descriptor: LocalFontDescriptor;
  extension: "otf" | "ttf" | null;
  fileName: string;
  id: string;
  relativePath: string | null;
}

const toArrayBuffer = (value: ArrayBuffer | Uint8Array): ArrayBuffer => {
  if (value instanceof ArrayBuffer) {
    return value.slice(0);
  }

  return value.buffer.slice(
    value.byteOffset,
    value.byteOffset + value.byteLength
  ) as ArrayBuffer;
};

const getNameRecordValue = (
  nameRecord: Record<string, string> | undefined,
  fallback = ""
) => {
  if (!nameRecord) {
    return fallback;
  }

  return (
    nameRecord.en ||
    nameRecord["en-US"] ||
    Object.values(nameRecord).find((value) => typeof value === "string") ||
    fallback
  );
};

export const parseProjectFontEntry = (
  input: ProjectFontInput
): ProjectFontEntry | null => {
  try {
    const bytes = toArrayBuffer(input.bytes);
    const byteView = new Uint8Array(bytes);
    const font = opentype.parse(bytes);
    const family = getNameRecordValue(font.names.fontFamily).trim();
    const fullName = getNameRecordValue(font.names.fullName, family).trim();
    const postscriptName = getNameRecordValue(
      font.names.postScriptName,
      fullName
    ).trim();
    const style = getNameRecordValue(
      font.names.fontSubfamily,
      "Regular"
    ).trim();

    if (!(family && fullName && postscriptName && style)) {
      return null;
    }

    const descriptor = createLocalFontDescriptor({
      family,
      fullName,
      postscriptName,
      style,
    });
    const extension = detectStandaloneFontExtension(byteView);
    const fileName =
      input.fileName ||
      input.relativePath?.split("/").at(-1) ||
      `${postscriptName}.${extension ?? "ttf"}`;

    return {
      bytes,
      descriptor,
      extension,
      fileName,
      id: getLocalFontId(descriptor),
      relativePath: input.relativePath ?? null,
    };
  } catch {
    return null;
  }
};
