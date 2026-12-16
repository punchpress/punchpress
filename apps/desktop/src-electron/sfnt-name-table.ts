import { open } from "node:fs/promises";

export interface SfntFontMetadata {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
}

export type SfntMetadataReadResult =
  | { kind: "fallback" }
  | { kind: "invalid" }
  | { kind: "ok"; metadata: SfntFontMetadata };

const SFNT_VERSIONS = new Set([0x00010000, 0x4f54544f, 0x74727565]);
const MAX_TABLE_COUNT = 256;
const MAX_NAME_TABLE_BYTES = 1024 * 1024;

const NAME_ID_FAMILY = 1;
const NAME_ID_SUBFAMILY = 2;
const NAME_ID_FULL_NAME = 4;
const NAME_ID_POSTSCRIPT_NAME = 6;
const TARGET_NAME_IDS = new Set([
  NAME_ID_FAMILY,
  NAME_ID_SUBFAMILY,
  NAME_ID_FULL_NAME,
  NAME_ID_POSTSCRIPT_NAME,
]);

const PLATFORM_UNICODE = 0;
const PLATFORM_MACINTOSH = 1;
const PLATFORM_WINDOWS = 3;
const WINDOWS_ENGLISH_US = 0x0409;
const MAC_ENGLISH = 0;

const MAC_ROMAN_HIGH =
  "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ";

const decodeUtf16Be = (buffer: Buffer, start: number, end: number) => {
  const codeUnits: number[] = [];

  for (let offset = start; offset + 1 < end; offset += 2) {
    codeUnits.push(buffer.readUInt16BE(offset));
  }

  return String.fromCharCode(...codeUnits).replaceAll("\0", "");
};

const decodeMacRoman = (buffer: Buffer, start: number, end: number) => {
  let result = "";

  for (let offset = start; offset < end; offset += 1) {
    const byte = buffer[offset] ?? 0;

    if (byte === 0) {
      continue;
    }

    result +=
      byte < 0x80
        ? String.fromCharCode(byte)
        : (MAC_ROMAN_HIGH[byte - 0x80] ?? "");
  }

  return result;
};

const getRecordPriority = (
  platformId: number,
  encodingId: number,
  languageId: number
) => {
  if (
    platformId === PLATFORM_WINDOWS &&
    (encodingId === 1 || encodingId === 10)
  ) {
    return languageId === WINDOWS_ENGLISH_US ? 5 : 3;
  }

  if (platformId === PLATFORM_UNICODE) {
    return 4;
  }

  if (platformId === PLATFORM_MACINTOSH && encodingId === 0) {
    return languageId === MAC_ENGLISH ? 2 : 1;
  }

  return 0;
};

const decodeRecordText = (
  buffer: Buffer,
  platformId: number,
  encodingId: number,
  start: number,
  end: number
) => {
  if (platformId === PLATFORM_WINDOWS || platformId === PLATFORM_UNICODE) {
    return decodeUtf16Be(buffer, start, end);
  }

  if (platformId === PLATFORM_MACINTOSH && encodingId === 0) {
    return decodeMacRoman(buffer, start, end);
  }

  return "";
};

export const parseSfntNameTable = (
  nameTable: Buffer
): SfntFontMetadata | null => {
  if (nameTable.length < 6) {
    return null;
  }

  const count = nameTable.readUInt16BE(2);
  const stringOffset = nameTable.readUInt16BE(4);
  const recordsEnd = 6 + count * 12;

  if (recordsEnd > nameTable.length || stringOffset > nameTable.length) {
    return null;
  }

  const bestValues = new Map<number, { priority: number; value: string }>();

  for (let index = 0; index < count; index += 1) {
    const recordOffset = 6 + index * 12;
    const platformId = nameTable.readUInt16BE(recordOffset);
    const encodingId = nameTable.readUInt16BE(recordOffset + 2);
    const languageId = nameTable.readUInt16BE(recordOffset + 4);
    const nameId = nameTable.readUInt16BE(recordOffset + 6);

    if (!TARGET_NAME_IDS.has(nameId)) {
      continue;
    }

    const priority = getRecordPriority(platformId, encodingId, languageId);
    const existing = bestValues.get(nameId);

    if (priority === 0 || (existing && existing.priority >= priority)) {
      continue;
    }

    const length = nameTable.readUInt16BE(recordOffset + 8);
    const offset = nameTable.readUInt16BE(recordOffset + 10);
    const start = stringOffset + offset;
    const end = start + length;

    if (length === 0 || end > nameTable.length) {
      continue;
    }

    const decoded = decodeRecordText(
      nameTable,
      platformId,
      encodingId,
      start,
      end
    ).trim();

    if (!decoded) {
      continue;
    }

    bestValues.set(nameId, { priority, value: decoded });
  }

  const family = bestValues.get(NAME_ID_FAMILY)?.value ?? "";
  const fullName = bestValues.get(NAME_ID_FULL_NAME)?.value || family;
  const postscriptName =
    bestValues.get(NAME_ID_POSTSCRIPT_NAME)?.value || fullName;
  const style = bestValues.get(NAME_ID_SUBFAMILY)?.value || "Regular";

  if (!(family && fullName && postscriptName && style)) {
    return null;
  }

  return {
    family,
    fullName,
    postscriptName,
    style,
  };
};

export const readSfntFontMetadata = async (
  filePath: string
): Promise<SfntMetadataReadResult> => {
  const fileHandle = await open(filePath, "r");

  try {
    const header = Buffer.allocUnsafe(12);
    const headerRead = await fileHandle.read(header, 0, 12, 0);

    if (headerRead.bytesRead < 12) {
      return { kind: "invalid" };
    }

    const sfntVersion = header.readUInt32BE(0);
    if (!SFNT_VERSIONS.has(sfntVersion)) {
      return { kind: "invalid" };
    }

    const numTables = header.readUInt16BE(4);
    if (numTables === 0 || numTables > MAX_TABLE_COUNT) {
      return { kind: "invalid" };
    }

    const directoryBytes = numTables * 16;
    const directory = Buffer.allocUnsafe(directoryBytes);
    const directoryRead = await fileHandle.read(
      directory,
      0,
      directoryBytes,
      12
    );

    if (directoryRead.bytesRead < directoryBytes) {
      return { kind: "invalid" };
    }

    let nameOffset = 0;
    let nameLength = 0;
    let hasOutlineTable = false;

    for (let index = 0; index < numTables; index += 1) {
      const entryOffset = index * 16;
      const tag = directory.toString("ascii", entryOffset, entryOffset + 4);

      if (tag === "name") {
        nameOffset = directory.readUInt32BE(entryOffset + 8);
        nameLength = directory.readUInt32BE(entryOffset + 12);
      } else if (tag === "glyf" || tag === "CFF " || tag === "CFF2") {
        hasOutlineTable = true;
      }
    }

    if (!hasOutlineTable) {
      return { kind: "invalid" };
    }

    if (
      nameOffset === 0 ||
      nameLength === 0 ||
      nameLength > MAX_NAME_TABLE_BYTES
    ) {
      return { kind: "fallback" };
    }

    const nameTable = Buffer.allocUnsafe(nameLength);
    const nameRead = await fileHandle.read(
      nameTable,
      0,
      nameLength,
      nameOffset
    );

    if (nameRead.bytesRead < nameLength) {
      return { kind: "fallback" };
    }

    const metadata = parseSfntNameTable(nameTable);
    return metadata ? { kind: "ok", metadata } : { kind: "fallback" };
  } catch {
    return { kind: "invalid" };
  } finally {
    await fileHandle.close();
  }
};
