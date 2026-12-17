import {
  createSnapshotFromNodes,
  type NodeDocument,
  normalizeNodesForSchema,
  PUNCH_SVG_NAMESPACE,
  type PunchRecord,
  type PunchSnapshot,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { createId } from "../../nodes";
import { importSvg } from "../import/svg/import-svg";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  parseSvgXml,
} from "../import/svg/parse-xml";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { shiftNodesBy } from "./multi-file-open-helpers";
import {
  isPunchRootElement,
  parseCommentRecords,
  parseFiniteAttr,
  parseRootFrameNode,
} from "./parse-svg-dom-helpers";
import {
  type PunchHydrationContext,
  walkPunchChildren,
} from "./parse-svg-hydration";

export interface ExternalVisualEditInfo {
  nodeId: string;
  nodeType: string;
}

export interface FrameOverride {
  background?: string | null;
  height?: number;
  id?: string;
  locked?: boolean;
  name?: string;
  width?: number;
  x?: number;
  y?: number;
}

export interface ParseSvgDocumentOptions {
  frameOverride?: FrameOverride;
  resolveImage?: (path: string) => string | undefined;
  resolveAssetBytes?: (
    relativePath: string
  ) => Promise<Uint8Array | null> | Uint8Array | null;
}

export interface ParsedSvgDocument {
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  commentRecords: PunchRecord[];
  externalVisualEdits: ExternalVisualEditInfo[];
  fontFiles: string[];
  isPunchPressSvg: boolean;
  nodes: NodeDocument[];
  permissiveImportedCount: number;
  rehydratedFromSourceIds: string[];
  rootOrder?: string;
  snapshot: PunchSnapshot;
}

export const isPunchPressSvg = (svgSource: string): boolean => {
  return (
    svgSource.includes(PUNCH_SVG_NAMESPACE) ||
    svgSource.includes("punch:type=") ||
    svgSource.includes("punch:format=") ||
    svgSource.includes("punch:frame-id=")
  );
};

export const mergeCommentRecordsIntoSnapshot = (
  snapshot: PunchSnapshot,
  commentRecords: readonly PunchRecord[]
): PunchSnapshot => {
  if (commentRecords.length === 0) {
    return snapshot;
  }

  const store = { ...snapshot.store };
  for (const record of commentRecords) {
    if (
      record &&
      typeof record.id === "string" &&
      (record.typeName === "comment-thread" || record.typeName === "comment")
    ) {
      store[record.id] = record;
    }
  }

  return { ...snapshot, store };
};

export const parseSvgDocument = async (
  svgSource: string,
  options: ParseSvgDocumentOptions = {}
): Promise<ParsedSvgDocument> => {
  const parsedXml = parseSvgXml(svgSource, DEFAULT_SVG_IMPORT_LIMITS);

  if ("error" in parsedXml) {
    throw new Error(parsedXml.error);
  }

  const { root } = parsedXml;
  const bakedVisualsByNodeId = new Map<string, BakedNodeVisual>();
  const externalVisualEdits: ExternalVisualEditInfo[] = [];
  const rehydratedFromSourceIds: string[] = [];
  const fontFiles = new Set<string>();

  if (!isPunchRootElement(root)) {
    const imported = await importSvg(svgSource, {
      resolveImage: options.resolveImage,
    });
    const assetsById = new Map(
      imported.records.assets.map((asset) => [asset.id, asset])
    );
    const importedNodes: NodeDocument[] = imported.records.nodes.map(
      (record) => {
        const {
          index: _index,
          meta: _meta,
          typeName: _typeName,
          ...node
        } = record;
        if (node.type === "image") {
          const asset = assetsById.get(node.assetId);
          return (
            asset?.props.src
              ? {
                  ...node,
                  mimeType: asset.props.mimeType,
                  src: asset.props.src,
                }
              : node
          ) as NodeDocument;
        }
        return node as NodeDocument;
      }
    );

    const frame = options.frameOverride
      ? await parseRootFrameNode(root, options)
      : null;
    const placed = frame
      ? [
          frame,
          ...shiftNodesBy(
            importedNodes,
            frame.transform.x,
            frame.transform.y
          ).map((node) =>
            node.parentId === ROOT_PARENT_ID
              ? { ...node, parentId: frame.id }
              : node
          ),
        ]
      : importedNodes;
    const normalized = normalizeNodesForSchema(
      placed as any[]
    ) as NodeDocument[];

    return {
      bakedVisualsByNodeId,
      commentRecords: [],
      externalVisualEdits,
      fontFiles: [],
      isPunchPressSvg: false,
      nodes: normalized,
      permissiveImportedCount: normalized.length,
      rehydratedFromSourceIds,
      snapshot: createSnapshotFromNodes(normalized),
    };
  }

  const nodes: NodeDocument[] = [];
  const rootFrame = await parseRootFrameNode(root, options);

  if (rootFrame) {
    nodes.push(rootFrame);
  }

  const rootOffsetX = rootFrame
    ? rootFrame.transform.x
    : parseFiniteAttr(root.getAttribute("punch:offset-x"), 0);
  const rootOffsetY = rootFrame
    ? rootFrame.transform.y
    : parseFiniteAttr(root.getAttribute("punch:offset-y"), 0);
  const rootParentId = rootFrame ? rootFrame.id : ROOT_PARENT_ID;

  const ctx: PunchHydrationContext = {
    bakedVisualsByNodeId,
    externalVisualEdits,
    fontFiles,
    nodes,
    options,
    permissiveImportedCount: 0,
    rehydratedFromSourceIds,
    root,
  };

  await walkPunchChildren(ctx, root, rootParentId, rootOffsetX, rootOffsetY);

  const seenIds = new Set<string>();
  const idRemap = new Map<string, string>();
  const dedupedNodes = nodes.map((entry) => {
    const parentId = idRemap.get(entry.parentId) ?? entry.parentId;
    if (seenIds.has(entry.id)) {
      const freshId = createId();
      idRemap.set(entry.id, freshId);
      seenIds.add(freshId);
      return { ...entry, id: freshId, parentId };
    }
    seenIds.add(entry.id);
    return parentId === entry.parentId ? entry : { ...entry, parentId };
  });

  const normalized = normalizeNodesForSchema(
    dedupedNodes as any[]
  ) as NodeDocument[];
  const commentRecords = parseCommentRecords(root);
  const snapshot = mergeCommentRecordsIntoSnapshot(
    createSnapshotFromNodes(normalized),
    commentRecords
  );

  return {
    bakedVisualsByNodeId,
    commentRecords,
    externalVisualEdits,
    fontFiles: [...fontFiles],
    isPunchPressSvg: true,
    rootOrder: root.getAttribute("punch:root-order") || undefined,
    nodes: normalized,
    permissiveImportedCount: ctx.permissiveImportedCount,
    rehydratedFromSourceIds,
    snapshot,
  };
};
