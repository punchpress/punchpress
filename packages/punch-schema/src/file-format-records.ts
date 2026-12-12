import {
  getIndicesBetween,
  MAIN_LANE,
  type SerializedStore,
} from "@punchpress/store";
import { type PunchRecord, punchSchema } from "./create-punch-schema";
import { createMaskAssetRecord, withoutMaskSrc } from "./mask-assets";
import { getOrderedNodes } from "./node-order";
import { createRasterAssetId } from "./normalize";
import type { AssetRecord } from "./records/asset-record";
import {
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
} from "./records/document-record";
import type { NodeRecord } from "./records/node-record";
import { DEFAULT_PAGE_ID, PageRecordType } from "./records/page-record";
import type { ImageMimeTypeDocument, NodeDocument } from "./schema";

const TYPE_ORDER = ["document", "page", "asset", "comment-thread", "comment"];
const DATA_URL_MIME_TYPE_PATTERN = /^data:([^;,]+)/;

export const toAssetRecordId = (assetId: string) => {
  return assetId.startsWith("asset:") ? assetId : `asset:${assetId}`;
};

export const nodesToStore = (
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

export const sortRecords = (store: SerializedStore<PunchRecord>) => {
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

export const groupByLane = (records: readonly PunchRecord[]) => {
  const lanes: Record<string, PunchRecord[]> = {};

  for (const record of records) {
    const lane = punchSchema.getType(record.typeName)?.lane ?? MAIN_LANE;
    lanes[lane] ??= [];
    lanes[lane].push(record);
  }

  return lanes;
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

const getTypeRank = (typeName: string) => {
  const rank = TYPE_ORDER.indexOf(typeName);
  return rank === -1 ? TYPE_ORDER.length : rank;
};
