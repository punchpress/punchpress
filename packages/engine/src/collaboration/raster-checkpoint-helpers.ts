import {
  type AssetRecord,
  AssetRecordType,
  type PunchRecord,
  type PunchStore,
} from "@punchpress/punch-schema";
import type { RasterNodeSnapshot } from "../raster/snapshot-raster-node";

export const getRepointedRasterIds = (
  store: PunchStore,
  updated: Record<string, [PunchRecord, PunchRecord]>
) => {
  const nodeIds = new Set<string>();
  const assetIds = new Set<string>();

  for (const [from, to] of Object.values(updated)) {
    if (
      to.typeName === "node" &&
      to.type === "image" &&
      from.typeName === "node" &&
      from.type === "image" &&
      from.assetId !== to.assetId
    ) {
      nodeIds.add(to.id);
    }

    if (
      to.typeName === "asset" &&
      from.typeName === "asset" &&
      from.props.src !== to.props.src
    ) {
      assetIds.add(to.id);
    }
  }

  if (assetIds.size > 0) {
    for (const record of Object.values(store.getRecords())) {
      if (
        record.typeName === "node" &&
        record.type === "image" &&
        assetIds.has(record.assetId)
      ) {
        nodeIds.add(record.id);
      }
    }
  }

  return nodeIds;
};

export const createCheckpointAsset = (
  node: { name?: string },
  snapshot: RasterNodeSnapshot
): AssetRecord => ({
  id: AssetRecordType.createId(),
  meta: {},
  props: {
    h: snapshot.pixelHeight,
    mimeType: "image/png",
    name: node.name || "Image",
    src: snapshot.src,
    w: snapshot.pixelWidth,
  },
  type: "image",
  typeName: "asset",
});
