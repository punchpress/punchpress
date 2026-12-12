import {
  type AssetRecord,
  AssetRecordType,
  type NodeRecord,
  NodeRecordType,
} from "@punchpress/punch-schema";
import { getIndexBetween } from "@punchpress/store";
import { hashBytes } from "./image-bytes";
import type { ImportSession, NodeDraft } from "./import-session";

const MAX_REPORTED_ERROR = 200;
const WHITESPACE = /\s+/g;

export const buildRecords = async (
  session: ImportSession,
  place?: (nodes: NodeDraft[]) => void
) => {
  const assets = (await createAssets(session)).filter((asset) =>
    passes(session, "image asset", () => AssetRecordType.validate(asset))
  );
  const assetIds = new Set(assets.map((asset) => asset.id));
  let nodes = keepValid(session, session.nodes, assetIds);

  if (place) {
    place(nodes);
    nodes = keepValid(session, nodes, assetIds);
  }

  nodes = pruneEmptyGroups(nodes);
  const usedAssetIds = new Set(nodes.map((node) => node.assetId));

  return {
    assets: assets.filter((asset) => usedAssetIds.has(asset.id)),
    nodes,
  };
};

export const toNodeRecords = (nodes: NodeDraft[]) => {
  const lastIndex = new Map<string, string>();

  return nodes.map((node) => {
    const index = getIndexBetween(lastIndex.get(node.parentId) ?? null, null);
    lastIndex.set(node.parentId, index);
    return toNodeRecord(node, index);
  });
};

const keepValid = (
  session: ImportSession,
  drafts: NodeDraft[],
  assetIds: Set<string>
) => {
  const dropped = new Set<string>();

  return drafts.filter((node) => {
    const kept =
      !dropped.has(node.parentId) &&
      (node.type !== "image" || assetIds.has(node.assetId as string)) &&
      passes(session, `${node.type} layer`, () =>
        NodeRecordType.validate(toNodeRecord(node, "a1"))
      );

    if (!kept) {
      dropped.add(node.id);
    }

    return kept;
  });
};

const toNodeRecord = (node: NodeDraft, index: string) =>
  ({ ...node, index, meta: {}, typeName: "node" }) as NodeRecord;

const passes = (session: ImportSession, what: string, validate: () => void) => {
  try {
    validate();
    return true;
  } catch (error) {
    session.report.add({
      kind: "invalid",
      message: `Skipped an invalid ${what}: ${String(error)
        .replace(WHITESPACE, " ")
        .slice(0, MAX_REPORTED_ERROR)}`,
    });
    return false;
  }
};

const createAssets = async (session: ImportSession) => {
  const assets = new Map<string, AssetRecord>();

  for (const image of session.images) {
    const id = `asset:${await hashBytes(image.bytes)}`;
    image.node.assetId = id;
    assets.set(id, {
      id,
      meta: {},
      props: {
        fileSize: image.bytes.length,
        h: image.pixelHeight,
        mimeType: image.mimeType,
        name: image.name,
        src: image.src,
        w: image.pixelWidth,
      },
      type: "image",
      typeName: "asset",
    });
  }

  return [...assets.values()];
};

const pruneEmptyGroups = (drafts: NodeDraft[]) => {
  let nodes = drafts;

  for (;;) {
    const parents = new Set(nodes.map((node) => node.parentId));
    const kept = nodes.filter(
      (node) => node.type !== "group" || parents.has(node.id)
    );

    if (kept.length === nodes.length) {
      return nodes;
    }

    nodes = kept;
  }
};
