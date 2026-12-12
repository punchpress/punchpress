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
import {
  groupByLane,
  nodesToStore,
  sortRecords,
  toAssetRecordId,
} from "./file-format-records";
import { withMaskSrc } from "./mask-assets";
import { getOrderedNodes } from "./node-order";
import { normalizeNodesForSchema } from "./normalize";
import { findRecordIssues } from "./records/validate-records";
import type { NodeDocument } from "./schema";
import { canonicalizeTreeOrder } from "./tree-order";

export { toAssetRecordId };

export const PUNCH_FILE_FORMAT_VERSION = 1;

export interface PunchFile {
  lanes?: Record<string, PunchRecord[]>;
  punchFileFormatVersion: typeof PUNCH_FILE_FORMAT_VERSION;
  records: PunchRecord[];
  schema: SerializedSchema;
}

export type PunchSnapshot = StoreSnapshot<PunchRecord>;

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
