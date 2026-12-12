import {
  type ArtboardNodeDocument,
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
import { getSubtreeNodeIds } from "../../nodes/node-tree";
import { buildGeometryByIdSafe } from "../export";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { buildSvgExport } from "../svg-export/svg-export";
import {
  collectContentAddressedAssets,
  collectContentAddressedFonts,
} from "./content-addressed-resources";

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
  loadFont: (font: LocalFontDescriptor) => Promise<unknown>;
  nodes: readonly NodeDocument[];
  readFontBytes?: (font: LocalFontDescriptor) => Promise<ArrayBuffer | null>;
}

export const buildFolderWorkspaceBundle = async ({
  commentRecords = [],
  fallbackVisuals,
  loadFont,
  nodes,
  readFontBytes,
}: BuildFolderWorkspaceOptions): Promise<FolderWorkspaceBundle> => {
  const [{ assets, hrefBySrc }, { fontFilesByFontId, fonts }, geometryById] =
    await Promise.all([
      collectContentAddressedAssets(nodes),
      collectContentAddressedFonts(nodes, readFontBytes),
      buildGeometryByIdSafe(nodes, loadFont),
    ]);

  const resolveAssetHref = (src: string) => hrefBySrc.get(src) ?? src;

  const artboards = nodes.filter(
    (node): node is ArtboardNodeDocument =>
      node.type === "artboard" && node.parentId === ROOT_PARENT_ID
  );
  const usedFileNames = new Set<string>();
  const frames: WorkspaceFrameEntry[] = [];
  const frameSvgs = new Map<string, string>();

  for (const artboard of artboards) {
    const file = slugifyFrameFileName(artboard.name, usedFileNames);
    const subtreeIds = new Set(getSubtreeNodeIds(nodes, artboard.id));
    const frameNodes = nodes.filter((node) => subtreeIds.has(node.id));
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

  const looseRootNodes = nodes.filter(
    (node) => node.parentId === ROOT_PARENT_ID && node.type !== "artboard"
  );
  let pasteboardSvg: string | null = null;

  if (looseRootNodes.length > 0) {
    const looseSubtreeIds = new Set<string>();
    for (const rootNode of looseRootNodes) {
      for (const id of getSubtreeNodeIds(nodes, rootNode.id)) {
        looseSubtreeIds.add(id);
      }
    }
    const pasteboardNodes = nodes.filter((node) =>
      looseSubtreeIds.has(node.id)
    );
    pasteboardSvg = buildSvgExport(pasteboardNodes, geometryById, {
      background: null,
      editable: true,
      fallbackVisuals,
      fontFilesByFontId,
      resolveAssetHref,
      role: "pasteboard",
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
