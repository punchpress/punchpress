import { PUNCH_DOCUMENT_MIME_TYPE } from "./constants";
import {
  type PunchFile,
  parsePunchFile,
  serializePunchFile,
} from "./file-format";
import type { AssetRecord } from "./records/asset-record";
import type { NodeRecord } from "./records/node-record";
import { createZipArchive, readZipArchive, type ZipEntry } from "./zip";

const MIMETYPE_PATH = "mimetype";
const DOCUMENT_PATH = "document.json";
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const DATA_URL_PATTERN = /^data:([^;,]+)(;base64)?,(.*)$/;

const BASE64_CHUNK = 0x80_00;

// Chunked: per-byte concatenation stalls on 30 MB print rasters.
const encodeBase64 = (bytes: Uint8Array) => {
  const chunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    chunks.push(
      String.fromCharCode(...bytes.subarray(offset, offset + BASE64_CHUNK))
    );
  }

  return btoa(chunks.join(""));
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
// asset's `src` at its entry. Host URLs pass through untouched. Each side
// lane (comments) gets its own `<lane>.json` entry beside `document.json`.
export const createPunchPackage = (contents: string) => {
  const snapshot = parsePunchFile(contents);
  const store = { ...snapshot.store };
  const assetEntries: ZipEntry[] = [];

  for (const record of Object.values(store)) {
    if (record.typeName === "node") {
      store[record.id] = packageSelectionChannels(record, assetEntries);
      continue;
    }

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

  const { lanes = {}, ...file }: PunchFile = JSON.parse(
    serializePunchFile({ ...snapshot, store })
  );
  const laneEntries = Object.entries(lanes).map(([lane, records]) => ({
    data: encodeJson({ records }),
    path: `${lane}${LANE_EXTENSION}`,
  }));

  return createZipArchive([
    {
      data: textEncoder.encode(PUNCH_DOCUMENT_MIME_TYPE),
      path: MIMETYPE_PATH,
    },
    { data: encodeJson(file), path: DOCUMENT_PATH },
    ...laneEntries,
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

  const snapshot = parsePunchFile(
    JSON.stringify(withLaneEntries(textDecoder.decode(documentEntry), entries))
  );
  const store = { ...snapshot.store };

  for (const record of Object.values(store)) {
    if (record.typeName === "node") {
      store[record.id] = hydrateSelectionChannels(record, entries);
      continue;
    }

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
const LANE_EXTENSION = ".json";

const encodeJson = (value: unknown) => {
  return textEncoder.encode(`${JSON.stringify(value, null, 2)}\n`);
};

// Folds root `<lane>.json` entries back into the file's `lanes`.
const withLaneEntries = (
  documentJson: string,
  entries: ReadonlyMap<string, Uint8Array>
) => {
  const file = JSON.parse(documentJson);

  for (const [path, data] of entries) {
    if (
      path === DOCUMENT_PATH ||
      path.includes("/") ||
      !path.endsWith(LANE_EXTENSION)
    ) {
      continue;
    }

    const lane = path.slice(0, -LANE_EXTENSION.length);
    file.lanes = {
      ...file.lanes,
      [lane]: JSON.parse(textDecoder.decode(data)).records,
    };
  }

  return file;
};

const getAssetEntryPath = (asset: AssetRecord, mimeType: string) => {
  // Percent-encoding keeps distinct ids on distinct entries.
  const name = encodeURIComponent(asset.id.slice("asset:".length));
  return `${ASSET_DIRECTORY}raster/${name}.${mimeType === "image/jpeg" ? "jpg" : "png"}`;
};

type NodeRecordWithChannels = NodeRecord & {
  selectionChannels?: Array<{ id: string; name: string; src: string }>;
};

// Saved selections (pp-selection) ride in the ZIP as PNG entries; the node
// record keeps each entry path in `src` until load turns it back into a data
// URL.
const packageSelectionChannels = (
  record: NodeRecordWithChannels,
  assetEntries: ZipEntry[]
): NodeRecord => {
  if (!record.selectionChannels) {
    return record;
  }

  return {
    ...record,
    selectionChannels: record.selectionChannels.map((channel) => {
      if (!channel.src.startsWith("data:")) {
        return channel;
      }

      const path = `${ASSET_DIRECTORY}channels/${encodeURIComponent(record.id)}/${encodeURIComponent(channel.id)}.png`;
      assetEntries.push({ data: decodeDataUrl(channel.src).bytes, path });
      return { ...channel, src: path };
    }),
  } as NodeRecord;
};

const hydrateSelectionChannels = (
  record: NodeRecordWithChannels,
  entries: ReadonlyMap<string, Uint8Array>
): NodeRecord => {
  if (!record.selectionChannels) {
    return record;
  }

  return {
    ...record,
    selectionChannels: record.selectionChannels.map((channel) => {
      if (!channel.src.startsWith(ASSET_DIRECTORY)) {
        return channel;
      }

      const entry = entries.get(channel.src);

      if (!entry) {
        throw new Error(`Punch package is missing selection ${channel.src}.`);
      }

      return { ...channel, src: encodeDataUrl(entry, "image/png") };
    }),
  } as NodeRecord;
};
