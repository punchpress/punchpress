import {
  MAIN_LANE,
  type SerializedSchema,
  type SerializedStore,
  type StoreSnapshot,
} from "@punchpress/store";
import { type PunchRecord, punchSchema } from "./create-punch-schema";
import {
  DocumentParseError,
  DocumentValidationError,
  UnsupportedDocumentVersionError,
} from "./errors";
import { convertLegacyDocument, convertLegacyNodes } from "./legacy-document";
import { withMaskSrc } from "./mask-assets";
import { getOrderedNodes } from "./node-order";
import { normalizeNodesForSchema } from "./normalize";
import { createDocumentAssetsFromNodes } from "./raster-assets";
import { findRecordIssues } from "./records/validate-records";
import type { NodeDocument } from "./schema";

// tldraw `.tldr` (`TldrawFile`): format version, serialized schema, records.
// `records` holds the drawing; `lanes` holds records that save with it but
// snapshot and undo apart (comments), keyed by lane name.
export const PUNCH_FILE_FORMAT_VERSION = 1;

export interface PunchFile {
  lanes?: Record<string, PunchRecord[]>;
  punchFileFormatVersion: typeof PUNCH_FILE_FORMAT_VERSION;
  records: PunchRecord[];
  schema: SerializedSchema;
}

export type PunchSnapshot = StoreSnapshot<PunchRecord>;

const TYPE_ORDER = ["document", "page", "asset", "comment-thread", "comment"];

// Accepts a v1 file or a legacy 1.8–1.12 document and returns a snapshot
// migrated to the current schema and checked for cross-record integrity.
export const parsePunchFile = (contents: string): PunchSnapshot => {
  const value = parseJson(contents);
  const store = isPunchFile(value)
    ? migrateFile(value)
    : convertLegacyDocument(contents);

  return validateSnapshot({ schema: punchSchema.serialize(), store });
};

export const serializePunchFile = (snapshot: PunchSnapshot) => {
  const { store } = validateSnapshot(snapshot);
  const { [MAIN_LANE]: records = [], ...lanes } = groupByLane(sortRecords(store));
  const file: PunchFile = {
    ...(Object.keys(lanes).length > 0 ? { lanes } : {}),
    punchFileFormatVersion: PUNCH_FILE_FORMAT_VERSION,
    records,
    schema: snapshot.schema,
  };

  return `${JSON.stringify(file, null, 2)}\n`;
};

// Builds a v1 snapshot from paint-ordered nodes in the engine's shape
// (images carry `src`, paths may carry the `segments` mirror), as fixtures,
// imports and benchmarks produce them.
export const createSnapshotFromNodes = (
  nodes: readonly NodeDocument[]
): PunchSnapshot => {
  const normalized = normalizeNodesForSchema(nodes as any[]) as NodeDocument[];

  return validateSnapshot({
    schema: punchSchema.serialize(),
    store: convertLegacyNodes({
      assets: createDocumentAssetsFromNodes(normalized),
      nodes: normalized,
    }),
  });
};

export const createPunchFileFromNodes = (nodes: readonly NodeDocument[]) => {
  return serializePunchFile(createSnapshotFromNodes(nodes));
};

// Paint-ordered nodes in the pre-store shape: no record envelope, image
// nodes carry their asset's `src` and `mimeType`, and layer masks their `src`. For readers that work on
// whole documents outside an editor (imports, tests).
export const getSnapshotNodes = (snapshot: PunchSnapshot): NodeDocument[] => {
  const records = Object.values(snapshot.store);
  const nodes = getOrderedNodes(
    records.filter((record) => record.typeName === "node")
  );

  const getAsset = (assetId: string) => {
    const asset = snapshot.store[assetId];
    return asset?.typeName === "asset" && asset.props.src ? asset : null;
  };

  return nodes.map((record) => {
    const { index: _index, meta: _meta, typeName: _typeName, ...node } =
      withMaskSrc(record, (assetId) => getAsset(assetId)?.props.src ?? null);

    if (node.type !== "image") {
      return node as NodeDocument;
    }

    const asset = getAsset(node.assetId);

    return (
      asset
        ? { ...node, mimeType: asset.props.mimeType, src: asset.props.src }
        : node
    ) as NodeDocument;
  });
};

const isPunchFile = (value: unknown): value is PunchFile => {
  return (
    !!value &&
    typeof value === "object" &&
    "punchFileFormatVersion" in value
  );
};

const migrateFile = (file: PunchFile): SerializedStore<PunchRecord> => {
  if (file.punchFileFormatVersion !== PUNCH_FILE_FORMAT_VERSION) {
    throw new UnsupportedDocumentVersionError(
      `Unsupported file format version: ${file.punchFileFormatVersion}`
    );
  }

  const laneRecords = Object.values(file.lanes ?? {});

  if (!(Array.isArray(file.records) && laneRecords.every(Array.isArray))) {
    throw new DocumentValidationError("records: Expected an array.");
  }

  const store: SerializedStore<PunchRecord> = {};

  for (const record of [file.records, ...laneRecords].flat()) {
    if (store[record?.id]) {
      throw new DocumentValidationError(`Duplicate record id: ${record.id}`);
    }

    store[record?.id] = record;
  }

  const result = punchSchema.migrateStoreSnapshot({
    schema: file.schema,
    store,
  });

  if (result.type === "error") {
    throw new UnsupportedDocumentVersionError(
      result.reason === "target-version-too-new"
        ? "This file was saved by a newer version of Punch Press."
        : `Could not upgrade this file (${result.reason}).`
    );
  }

  return result.value;
};

const validateSnapshot = (snapshot: PunchSnapshot): PunchSnapshot => {
  for (const record of Object.values(snapshot.store)) {
    try {
      punchSchema.validateRecord(record, null);
    } catch (error) {
      throw new DocumentValidationError(
        `${record?.id ?? "record"}: ${formatError(error)}`,
        { cause: error }
      );
    }
  }

  const issues = findRecordIssues(snapshot.store);

  if (issues.length > 0) {
    throw new DocumentValidationError(issues.join("; "));
  }

  return snapshot;
};

// Stable, reviewable order: document, page, assets, nodes in paint order,
// then everything else by type and id.
const sortRecords = (store: SerializedStore<PunchRecord>) => {
  const records = Object.values(store);
  const nodes = getOrderedNodes(
    records.filter((record) => record.typeName === "node")
  );
  const others = records
    .filter((record) => record.typeName !== "node")
    .sort(
      (a, b) =>
        getTypeRank(a.typeName) - getTypeRank(b.typeName) ||
        (a.id < b.id ? -1 : 1)
    );
  const nodesAt = others.findIndex(
    (record) => getTypeRank(record.typeName) > getTypeRank("asset")
  );

  return nodesAt === -1
    ? [...others, ...nodes]
    : [...others.slice(0, nodesAt), ...nodes, ...others.slice(nodesAt)];
};

const getTypeRank = (typeName: string) => {
  const rank = TYPE_ORDER.indexOf(typeName);
  return rank === -1 ? TYPE_ORDER.length : rank;
};

const groupByLane = (records: readonly PunchRecord[]) => {
  const lanes: Record<string, PunchRecord[]> = {};

  for (const record of records) {
    const lane = punchSchema.getType(record.typeName)?.lane ?? MAIN_LANE;
    lanes[lane] ??= [];
    lanes[lane].push(record);
  }

  return lanes;
};

const parseJson = (contents: string) => {
  try {
    return JSON.parse(contents);
  } catch (error) {
    throw new DocumentParseError("Document is not valid JSON.", {
      cause: error,
    });
  }
};

const formatError = (error: unknown) => {
  const issues = (error as { issues?: Array<{ message: string; path: unknown[] }> })
    ?.issues;

  return issues
    ? issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
    : String(error);
};
