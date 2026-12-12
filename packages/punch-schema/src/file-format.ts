import {
  getIndicesBetween,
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
import {
  createMaskAssetRecord,
  withMaskSrc,
  withoutMaskSrc,
} from "./mask-assets";
import { getOrderedNodes } from "./node-order";
import { createRasterAssetId, normalizeNodesForSchema } from "./normalize";
import type { AssetRecord } from "./records/asset-record";
import {
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
} from "./records/document-record";
import type { NodeRecord } from "./records/node-record";
import { DEFAULT_PAGE_ID, PageRecordType } from "./records/page-record";
import { findRecordIssues } from "./records/validate-records";
import type { ImageMimeTypeDocument, NodeDocument } from "./schema";
import { canonicalizeTreeOrder } from "./tree-order";

// Canonical serialized store snapshot format: format version, serialized
// schema, records (main lane), and optional side lanes (e.g. comments).
export const PUNCH_FILE_FORMAT_VERSION = 1;

export interface PunchFile {
  lanes?: Record<string, PunchRecord[]>;
  punchFileFormatVersion: typeof PUNCH_FILE_FORMAT_VERSION;
  records: PunchRecord[];
  schema: SerializedSchema;
}

export type PunchSnapshot = StoreSnapshot<PunchRecord>;

const TYPE_ORDER = ["document", "page", "asset", "comment-thread", "comment"];
const DATA_URL_MIME_TYPE_PATTERN = /^data:([^;,]+)/;

// Parses a canonical serialized store snapshot and validates cross-record
// integrity against the current schema.
export const parsePunchFile = (contents: string): PunchSnapshot => {
  const value = parseJson(contents);

  if (!isPunchFile(value)) {
    throw new UnsupportedDocumentVersionError(
      "Document is not a supported PunchPress snapshot."
    );
  }

  return validateSnapshot({
    schema: punchSchema.serialize(),
    store: migrateFile(value),
  });
};

export const serializePunchFile = (snapshot: PunchSnapshot) => {
  const { store } = validateSnapshot(snapshot);
  const { [MAIN_LANE]: records = [], ...lanes } = groupByLane(
    sortRecords(store)
  );
  const file: PunchFile = {
    ...(Object.keys(lanes).length > 0 ? { lanes } : {}),
    punchFileFormatVersion: PUNCH_FILE_FORMAT_VERSION,
    records,
    schema: snapshot.schema,
  };

  return `${JSON.stringify(file, null, 2)}\n`;
};

// Builds a canonical snapshot from paint-ordered nodes in the engine's shape
// (images carry `src`, paths may carry the `segments` mirror), as SVG parsing,
// imports, fixtures, and benchmarks produce them.
export const createSnapshotFromNodes = (
  nodes: readonly NodeDocument[]
): PunchSnapshot => {
  const normalized = canonicalizeTreeOrder(
    normalizeNodesForSchema(
      nodes as readonly Record<string, unknown>[]
    ) as unknown as NodeDocument[]
  );

  return validateSnapshot({
    schema: punchSchema.serialize(),
    store: nodesToStore(normalized),
  });
};

export const createPunchFileFromNodes = (nodes: readonly NodeDocument[]) => {
  return serializePunchFile(createSnapshotFromNodes(nodes));
};

// Paint-ordered nodes in the engine's shape: no record envelope, image nodes
// carry their asset's `src` and `mimeType`, and layer masks their `src`.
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
    const {
      index: _index,
      meta: _meta,
      typeName: _typeName,
      ...node
    } = withMaskSrc(record, (assetId) => getAsset(assetId)?.props.src ?? null);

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

export const toAssetRecordId = (assetId: string) => {
  return assetId.startsWith("asset:") ? assetId : `asset:${assetId}`;
};

const nodesToStore = (
  nodes: readonly NodeDocument[]
): SerializedStore<PunchRecord> => {
  const store: SerializedStore<PunchRecord> = {
    [DOCUMENT_RECORD_ID]: DocumentRecordType.create({ id: DOCUMENT_RECORD_ID }),
    [DEFAULT_PAGE_ID]: PageRecordType.create({ id: DEFAULT_PAGE_ID }),
  };
  const indexById = getNodeIndices(nodes);

  for (const node of nodes) {
    if (node.type === "image") {
      const asset = toAssetRecord(node);
      store[asset.id] ??= asset;
    }

    const record = toNodeRecord(
      withMaskAsset(node, store),
      indexById.get(node.id) as string
    );
    store[record.id] = record;
  }

  return store;
};

const getNodeIndices = (nodes: readonly NodeDocument[]) => {
  const siblingsByParent = new Map<string, string[]>();

  for (const node of nodes) {
    const siblings = siblingsByParent.get(node.parentId) ?? [];
    siblings.push(node.id);
    siblingsByParent.set(node.parentId, siblings);
  }

  const indexById = new Map<string, string>();

  for (const siblings of siblingsByParent.values()) {
    const indices = getIndicesBetween(null, null, siblings.length);
    siblings.forEach((id, position) => indexById.set(id, indices[position]));
  }

  return indexById;
};

const withMaskAsset = (
  node: NodeDocument,
  store: SerializedStore<PunchRecord>
): NodeDocument => {
  if (!("mask" in node && node.mask?.src)) {
    return node;
  }

  const assetId = toAssetRecordId(
    node.mask.assetId || createRasterAssetId(`${node.id}-mask`)
  );
  store[assetId] ??= createMaskAssetRecord(assetId, node.mask, node.mask.src);

  return withoutMaskSrc({ ...node, mask: { ...node.mask, assetId } });
};

const toNodeRecord = (node: NodeDocument, index: string): NodeRecord => {
  if (node.type !== "image") {
    return { ...node, index, meta: {}, typeName: "node" } as NodeRecord;
  }

  const { mimeType: _mimeType, src: _src, ...imageNode } = node;

  return {
    ...imageNode,
    assetId: toAssetRecordId(node.assetId),
    index,
    meta: {},
    typeName: "node",
  };
};

const getImageMimeTypeFromDataUrl = (
  src: unknown
): ImageMimeTypeDocument | null => {
  if (typeof src !== "string") {
    return null;
  }

  const mimeType = DATA_URL_MIME_TYPE_PATTERN.exec(src)?.[1];

  return mimeType === "image/jpeg" || mimeType === "image/png"
    ? mimeType
    : null;
};

const toAssetRecord = (
  node: Extract<NodeDocument, { type: "image" }>
): AssetRecord => {
  return {
    id: toAssetRecordId(node.assetId),
    meta: {},
    props: {
      h: node.pixelHeight || node.height || 1,
      mimeType:
        getImageMimeTypeFromDataUrl(node.src) || node.mimeType || "image/png",
      name: node.name,
      src: node.src ?? null,
      w: node.pixelWidth || node.width || 1,
    },
    type: "image",
    typeName: "asset",
  };
};

const isPunchFile = (value: unknown): value is PunchFile => {
  return (
    !!value && typeof value === "object" && "punchFileFormatVersion" in value
  );
};

const migrateFile = (file: PunchFile): SerializedStore<PunchRecord> => {
  if (file.punchFileFormatVersion !== PUNCH_FILE_FORMAT_VERSION) {
    throw new UnsupportedDocumentVersionError(
      `Unsupported snapshot format version: ${file.punchFileFormatVersion}`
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
        ? "This snapshot was saved by a newer version of Punch Press."
        : `Could not upgrade this snapshot (${result.reason}).`
    );
  }

  return result.value;
};

const validateSnapshot = (snapshot: PunchSnapshot): PunchSnapshot => {
  const validatedStore: SerializedStore<PunchRecord> = {};

  for (const [id, record] of Object.entries(snapshot.store)) {
    try {
      validatedStore[id] = punchSchema.validateRecord(record, null);
    } catch (error) {
      throw new DocumentValidationError(
        `${record?.id ?? "record"}: ${formatError(error)}`,
        { cause: error }
      );
    }
  }

  const issues = findRecordIssues(validatedStore);

  if (issues.length > 0) {
    throw new DocumentValidationError(issues.join("; "));
  }

  return {
    schema: snapshot.schema,
    store: validatedStore,
  };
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
  const issues = (
    error as { issues?: Array<{ message: string; path: unknown[] }> }
  )?.issues;

  return issues
    ? issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")
    : String(error);
};
