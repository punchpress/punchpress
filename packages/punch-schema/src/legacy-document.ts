import { getIndicesBetween, type SerializedStore } from "@punchpress/store";
import type { PunchRecord } from "./create-punch-schema";
import { parseDesignDocument } from "./load";
import { createMaskAssetRecord, withoutMaskSrc } from "./mask-assets";
import { createRasterAssetId } from "./normalize";
import { getImageMimeTypeFromDataUrl } from "./raster-assets";
import type { AssetRecord } from "./records/asset-record";
import {
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
} from "./records/document-record";
import type { NodeRecord } from "./records/node-record";
import { DEFAULT_PAGE_ID, PageRecordType } from "./records/page-record";
import type { DesignDocument, NodeDocument } from "./schema";

// Converts a pre-record `{ version, nodes, assets }` document (1.8–1.12)
// into v1 records: array order becomes per-parent `index`, raster assets
// become `asset:` records, and image pixels move from nodes onto assets.
export const convertLegacyDocument = (
  contents: string
): SerializedStore<PunchRecord> => {
  return convertLegacyNodes(parseDesignDocument(contents));
};

export const convertLegacyNodes = (
  document: Pick<DesignDocument, "assets" | "nodes">
): SerializedStore<PunchRecord> => {
  const store: SerializedStore<PunchRecord> = {
    [DOCUMENT_RECORD_ID]: DocumentRecordType.create({ id: DOCUMENT_RECORD_ID }),
    [DEFAULT_PAGE_ID]: PageRecordType.create({ id: DEFAULT_PAGE_ID }),
  };
  const indexById = getLegacyIndices(document.nodes);

  for (const node of document.nodes) {
    if (node.type === "image") {
      const asset = toAssetRecord(node, document.assets[node.assetId]);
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

export const toAssetRecordId = (legacyAssetId: string) => {
  return legacyAssetId.startsWith("asset:")
    ? legacyAssetId
    : `asset:${legacyAssetId}`;
};

const getLegacyIndices = (nodes: readonly NodeDocument[]) => {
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

// Engine-shaped nodes (fixtures, imports) may carry mask pixels as `src`.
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

const toAssetRecord = (
  node: Extract<NodeDocument, { type: "image" }>,
  legacyAsset: DesignDocument["assets"][string] | undefined
): AssetRecord => {
  return {
    id: toAssetRecordId(node.assetId),
    meta: {},
    props: {
      h: legacyAsset?.height || node.pixelHeight || node.height || 1,
      mimeType:
        getImageMimeTypeFromDataUrl(node.src) ||
        node.mimeType ||
        legacyAsset?.currentMimeType ||
        "image/png",
      name: legacyAsset?.name || node.name,
      src: node.src ?? legacyAsset?.ref ?? null,
      w: legacyAsset?.width || node.pixelWidth || node.width || 1,
    },
    type: "image",
    typeName: "asset",
  };
};
