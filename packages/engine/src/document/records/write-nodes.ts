import {
  type AssetRecord,
  AssetRecordType,
  createMaskAssetRecord,
  createRasterAssetId,
  getNodeAssetIds,
  type NodeRecord,
  type PunchRecord,
  type PunchStore,
  ROOT_PARENT_ID,
  toAssetRecordId,
  withoutMaskSrc,
} from "@punchpress/punch-schema";
import { normalizePathNodeContours } from "../../nodes/path/path-contours";
import { assignNodeIndices } from "./node-indices";
import type { NodeProjection } from "./node-projection";

type Records = Readonly<Record<string, PunchRecord>>;

interface WriteContext {
  onAssetWritten: (asset: AssetRecord) => void;
  projection: NodeProjection;
  resolveSrc: (asset: AssetRecord) => string | null;
  store: PunchStore;
}

const DATA_URL_MIME_TYPE = /^data:(image\/(?:png|jpeg))[;,]/;

// Applies an engine `nodes` array write to the record store as one atomic
// diff: changed nodes are put, missing nodes removed, array order becomes
// sibling `index`, and image pixels move onto asset records.
export const writeNodesToStore = (
  nodes: readonly any[],
  { onAssetWritten, projection, resolveSrc, store }: WriteContext
) => {
  const records = store.getRecords();
  const getNodeRecord = (id: string) => {
    const record = records[id];
    return record?.typeName === "node" ? record : undefined;
  };
  const indexById = projection.hasSameOrder(nodes)
    ? null
    : assignNodeIndices(nodes, getNodeRecord);
  const assetPuts = new Map<string, AssetRecord>();
  const nodePuts: NodeRecord[] = [];
  const nextIds = new Set<string>();

  for (const node of nodes) {
    nextIds.add(node.id);
    const current = getNodeRecord(node.id);
    const index = indexById?.get(node.id) ?? current?.index;

    if (
      current &&
      projection.getRecord(node) === current &&
      index === current.index
    ) {
      continue;
    }

    const writePixels = (pixels: PixelRef) =>
      getPixelAssetId(pixels, records, assetPuts, resolveSrc);

    nodePuts.push(
      toNodeRecord(
        withMaskAssetId(node, writePixels),
        index as string,
        current?.meta ?? {},
        (imageNode) =>
          writePixels({
            assetId: imageNode.assetId || createRasterAssetId(imageNode.id),
            create: (id, src, assetMeta) =>
              createImageAsset(id, imageNode, src, assetMeta),
            nodeId: imageNode.id,
            src: imageNode.src || null,
          })
      )
    );
  }

  const removedIds = Object.keys(records).filter(
    (id) => records[id].typeName === "node" && !nextIds.has(id)
  );

  if (
    assetPuts.size === 0 &&
    nodePuts.length === 0 &&
    removedIds.length === 0
  ) {
    return;
  }

  store.atomic(() => {
    store.put([...assetPuts.values(), ...nodePuts]);
    store.remove(removedIds);
  });

  for (const asset of assetPuts.values()) {
    onAssetWritten(asset);
  }
};

const toNodeRecord = (
  input: any,
  index: string,
  meta: NodeRecord["meta"],
  getAssetId: (node: any) => string
): NodeRecord => {
  const node = input.parentId ? input : { ...input, parentId: ROOT_PARENT_ID };

  if (node.type === "path") {
    const {
      closed: _closed,
      segments: _segments,
      ...pathNode
    } = normalizePathNodeContours(node);
    return { ...pathNode, index, meta, typeName: "node" };
  }

  if (node.type !== "image") {
    return { ...node, index, meta, typeName: "node" };
  }

  const { mimeType: _mimeType, src: _src, ...imageNode } = node;

  return {
    ...imageNode,
    assetId: getAssetId(node),
    index,
    meta,
    typeName: "node",
  };
};

interface PixelRef {
  assetId: string;
  create: (
    id: string,
    src: string | null,
    meta?: AssetRecord["meta"]
  ) => AssetRecord;
  nodeId: string;
  src: string | null;
}

// A layer mask's pixels move onto their own asset like image pixels do.
const withMaskAssetId = (
  node: any,
  writePixels: (pixels: PixelRef) => string
) => {
  if (!node.mask?.src) {
    return node;
  }

  const assetId = writePixels({
    assetId: node.mask.assetId || createRasterAssetId(`${node.id}-mask`),
    create: (id, src, meta) => createMaskAssetRecord(id, node.mask, src, meta),
    nodeId: node.id,
    src: node.mask.src,
  });

  return withoutMaskSrc({ ...node, mask: { ...node.mask, assetId } });
};

// Reuses the asset while its pixels match, writes new pixels onto it when no
// other node shares it, and copies on write when one does.
const getPixelAssetId = (
  { assetId: requestedId, create, nodeId, src }: PixelRef,
  records: Records,
  assetPuts: Map<string, AssetRecord>,
  resolveSrc: (asset: AssetRecord) => string | null
) => {
  const assetId = toAssetRecordId(requestedId);
  const asset = (assetPuts.get(assetId) ?? records[assetId]) as
    | AssetRecord
    | undefined;

  if (asset?.typeName !== "asset") {
    assetPuts.set(assetId, create(assetId, src));
    return assetId;
  }

  if (!src || src === asset.props.src || src === resolveSrc(asset)) {
    return assetId;
  }

  if (!isAssetShared(assetId, nodeId, records)) {
    assetPuts.set(assetId, create(assetId, src, asset.meta));
    return assetId;
  }

  const copyId = AssetRecordType.createId();
  assetPuts.set(copyId, create(copyId, src));
  return copyId;
};

const isAssetShared = (assetId: string, nodeId: string, records: Records) => {
  for (const id in records) {
    const record = records[id];

    if (
      record.typeName === "node" &&
      record.id !== nodeId &&
      getNodeAssetIds(record).includes(assetId)
    ) {
      return true;
    }
  }

  return false;
};

const createImageAsset = (
  id: string,
  node: any,
  src: string | null,
  meta: AssetRecord["meta"] = {}
): AssetRecord => {
  const mimeType =
    DATA_URL_MIME_TYPE.exec(src ?? "")?.[1] ??
    (node.mimeType === "image/jpeg" ? "image/jpeg" : "image/png");

  return {
    id,
    meta,
    props: {
      h: Math.abs(node.pixelHeight || node.baseHeight || node.height) || 1,
      mimeType: mimeType as AssetRecord["props"]["mimeType"],
      name: node.name || "Image",
      src,
      w: Math.abs(node.pixelWidth || node.baseWidth || node.width) || 1,
    },
    type: "image",
    typeName: "asset",
  };
};
