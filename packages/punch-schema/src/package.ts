import { PUNCH_DOCUMENT_MIME_TYPE } from "./constants";
import { parsePunchFile, serializePunchFile } from "./file-format";
import type { AssetRecord } from "./records/asset-record";
import { createZipArchive, readZipArchive, type ZipEntry } from "./zip";

const MIMETYPE_PATH = "mimetype";
const DOCUMENT_PATH = "document.json";
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const DATA_URL_PATTERN = /^data:([^;,]+)(;base64)?,(.*)$/;

const encodeBase64 = (bytes: Uint8Array) => {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
};

const decodeBase64 = (value: string) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
};

const decodeDataUrl = (src: string) => {
  const match = DATA_URL_PATTERN.exec(src);

  if (!match) {
    throw new Error("Raster asset source is not a data URL.");
  }

  const mimeType = match[1];
  const isBase64 = Boolean(match[2]);
  const payload = match[3] || "";

  return {
    bytes: isBase64
      ? decodeBase64(payload)
      : textEncoder.encode(decodeURIComponent(payload)),
    mimeType,
  };
};

const encodeDataUrl = (bytes: Uint8Array, mimeType: string) => {
  return `data:${mimeType};base64,${encodeBase64(bytes)}`;
};

export const isPunchPackageBytes = (contents: ArrayBuffer | Uint8Array) => {
  const bytes = contents instanceof Uint8Array ? contents : new Uint8Array(contents);

  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
};

// The built-in asset store keeps pixels as data URLs in memory; a saved
// `.punch` package moves them into `assets/raster/*` entries and points each
// asset's `src` at its entry. Host URLs pass through untouched.
export const createPunchPackage = (contents: string) => {
  const snapshot = parsePunchFile(contents);
  const store = { ...snapshot.store };
  const assetEntries: ZipEntry[] = [];

  for (const record of Object.values(store)) {
    if (record.typeName !== "asset" || !record.props.src?.startsWith("data:")) {
      continue;
    }

    const { bytes, mimeType } = decodeDataUrl(record.props.src);
    const path = getAssetEntryPath(record, mimeType);

    assetEntries.push({ data: bytes, path });
    store[record.id] = {
      ...record,
      props: { ...record.props, fileSize: bytes.length, src: path },
    };
  }

  return createZipArchive([
    {
      data: textEncoder.encode(PUNCH_DOCUMENT_MIME_TYPE),
      path: MIMETYPE_PATH,
    },
    {
      data: textEncoder.encode(serializePunchFile({ ...snapshot, store })),
      path: DOCUMENT_PATH,
    },
    ...assetEntries,
  ]);
};

export const loadPunchPackageContents = (
  contents: ArrayBuffer | Uint8Array
) => {
  const bytes = contents instanceof Uint8Array ? contents : new Uint8Array(contents);
  const entries = readZipArchive(bytes);
  const mimetype = entries.get(MIMETYPE_PATH);

  if (mimetype && textDecoder.decode(mimetype) !== PUNCH_DOCUMENT_MIME_TYPE) {
    throw new Error("File is not a PunchPress document package.");
  }

  const documentEntry = entries.get(DOCUMENT_PATH);

  if (!documentEntry) {
    throw new Error("Punch package is missing document.json.");
  }

  const snapshot = parsePunchFile(textDecoder.decode(documentEntry));
  const store = { ...snapshot.store };

  for (const record of Object.values(store)) {
    if (record.typeName !== "asset" || !record.props.src?.startsWith(ASSET_DIRECTORY)) {
      continue;
    }

    const entry = entries.get(record.props.src);

    if (!entry) {
      throw new Error(`Punch package is missing raster asset ${record.props.src}.`);
    }

    store[record.id] = {
      ...record,
      props: {
        ...record.props,
        src: encodeDataUrl(entry, record.props.mimeType),
      },
    };
  }

  return serializePunchFile({ ...snapshot, store });
};

const ASSET_DIRECTORY = "assets/";

const getAssetEntryPath = (asset: AssetRecord, mimeType: string) => {
  const name = asset.id.slice("asset:".length).replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${ASSET_DIRECTORY}raster/${name}.${mimeType === "image/jpeg" ? "jpg" : "png"}`;
};
