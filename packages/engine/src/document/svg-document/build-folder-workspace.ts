import {
  type LocalFontDescriptor,
  type NodeDocument,
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_WORKSPACE_SCHEMA,
  type PunchRecord,
  ROOT_PARENT_ID,
  serializeWorkspaceManifest,
  slugifyFrameFileName,
  type WorkspaceFrameEntry,
  type WorkspaceManifest,
} from "@punchpress/punch-schema";
import { buildGeometryByIdSafe } from "../export";
import type { CachedGeometryReader } from "../export-geometry";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { buildSvgExport } from "../svg-export/svg-export";
import {
  collectContentAddressedAssets,
  collectContentAddressedFonts,
} from "./content-addressed-resources";
import { bucketNodesByTopLevelRoot, getRootOrder } from "./frame-node-buckets";

export const WORKSPACE_COMMENTS_FILE_NAME = "comments.json";

export interface FolderWorkspaceBundle {
  assets: Map<string, Uint8Array>;
  commentsJson: string | null;
  fonts: Map<string, Uint8Array>;
  frameSvgs: Map<string, string>;
  manifest: WorkspaceManifest;
  manifestJson: string;
  pasteboardSvg: string | null;
}

export interface BuildFolderWorkspaceOptions {
  commentRecords?: readonly PunchRecord[];
  fallbackVisuals?: ReadonlyMap<string, BakedNodeVisual>;
  getCachedGeometry?: CachedGeometryReader;
  loadFont: (font: LocalFontDescriptor) => Promise<unknown>;
  nodes: readonly NodeDocument[];
  readFontBytes?: (font: LocalFontDescriptor) => Promise<ArrayBuffer | null>;
  skipFrameIds?: ReadonlySet<string>;
}

export const buildFolderWorkspaceBundle = async ({
  commentRecords = [],
  fallbackVisuals,
  getCachedGeometry,
  loadFont,
  nodes,
  readFontBytes,
  skipFrameIds,
}: BuildFolderWorkspaceOptions): Promise<FolderWorkspaceBundle> => {
  const { artboards, looseRootNodes, nodesByRootId } =
    bucketNodesByTopLevelRoot(nodes);

  const activeNodes =
    skipFrameIds && skipFrameIds.size > 0
      ? (() => {
          const activeIds = new Set<string>();
          for (const artboard of artboards) {
            if (skipFrameIds.has(artboard.id)) {
              continue;
            }
            for (const node of nodesByRootId.get(artboard.id) ?? []) {
              activeIds.add(node.id);
            }
          }
          for (const rootNode of looseRootNodes) {
            for (const node of nodesByRootId.get(rootNode.id) ?? []) {
              activeIds.add(node.id);
            }
          }
          return nodes.filter((node) => activeIds.has(node.id));
        })()
      : nodes;

  const [{ assets, hrefBySrc }, { fontFilesByFontId, fonts }, geometryById] =
    await Promise.all([
      collectContentAddressedAssets(activeNodes),
      collectContentAddressedFonts(activeNodes, readFontBytes),
      buildGeometryByIdSafe(activeNodes, loadFont, { getCachedGeometry }),
    ]);

  const resolveAssetHref = (src: string) => hrefBySrc.get(src) ?? src;

  const usedFileNames = new Set<string>();
  const frames: WorkspaceFrameEntry[] = [];
  const frameSvgs = new Map<string, string>();

  for (const artboard of artboards) {
    const file = slugifyFrameFileName(artboard.name, usedFileNames);
    if (!skipFrameIds?.has(artboard.id)) {
      const frameNodes = nodesByRootId.get(artboard.id) ?? [artboard];
      const svg = buildSvgExport(frameNodes, geometryById, {
        background: artboard.background,
        editable: true,
        fallbackVisuals,
        fontFilesByFontId,
        frameNode: artboard,
        height: artboard.height,
        offsetX: artboard.transform.x,
        offsetY: artboard.transform.y,
        resolveAssetHref,
        rootId: artboard.id,
        width: artboard.width,
      });

      frameSvgs.set(file, svg);
    }
    frames.push({
      background: artboard.background,
      file,
      height: artboard.height,
      id: artboard.id,
      locked: artboard.locked,
      name: artboard.name,
      width: artboard.width,
      x: artboard.transform.x,
      y: artboard.transform.y,
    });
  }

  let pasteboardSvg: string | null = null;

  if (looseRootNodes.length > 0) {
    const looseRootIds = new Set(looseRootNodes.map((node) => node.id));
    const pasteboardNodes =
      looseRootIds.size === 1
        ? (nodesByRootId.get(looseRootNodes[0].id) ?? looseRootNodes)
        : (() => {
            const looseSubtreeIds = new Set<string>();
            for (const rootNode of looseRootNodes) {
              for (const node of nodesByRootId.get(rootNode.id) ?? []) {
                looseSubtreeIds.add(node.id);
              }
            }
            return nodes.filter((node) => looseSubtreeIds.has(node.id));
          })();
    pasteboardSvg = buildSvgExport(pasteboardNodes, geometryById, {
      background: null,
      editable: true,
      fallbackVisuals,
      fontFilesByFontId,
      resolveAssetHref,
      role: "pasteboard",
      rootOrder: getRootOrder(nodes),
      rootId: ROOT_PARENT_ID,
      rootNodes: looseRootNodes,
    });
  }

  const commentsJson =
    commentRecords.length > 0
      ? `${JSON.stringify({ records: commentRecords }, null, 2)}\n`
      : null;

  const manifest: WorkspaceManifest = {
    ...(commentsJson ? { comments: WORKSPACE_COMMENTS_FILE_NAME } : {}),
    frames,
    ...(pasteboardSvg ? { pasteboard: PUNCH_PASTEBOARD_FILE_NAME } : {}),
    schema: PUNCH_WORKSPACE_SCHEMA,
  };

  return {
    assets,
    commentsJson,
    fonts,
    frameSvgs,
    manifest,
    manifestJson: serializeWorkspaceManifest(manifest),
    pasteboardSvg,
  };
};
