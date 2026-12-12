import {
  type ArtboardNodeDocument,
  createSnapshotFromNodes,
  type LocalFontDescriptor,
  type NodeDocument,
  normalizeNodesForSchema,
  parseWorkspaceManifest,
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_WORKSPACE_SCHEMA,
  type PunchRecord,
  type PunchSnapshot,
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
import { parseMultiFileCanvas } from "./multi-file-open";
import {
  type ExternalVisualEditInfo,
  mergeCommentRecordsIntoSnapshot,
  parseSvgDocument,
} from "./parse-svg-document";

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

export interface OpenedFolderFontFile {
  bytes: Uint8Array;
  fileName: string;
  relativePath: string;
}

export type OpenedFolderVisualFile =
  | {
      kind: "svg";
      name: string;
      text: string;
    }
  | {
      bytes: Uint8Array;
      kind: "image";
      mimeType: "image/jpeg" | "image/png";
      name: string;
    };

export interface OpenedFolderContents {
  assets: Record<string, Uint8Array>;
  commentsJson?: string | null;
  folderName: string;
  fonts: OpenedFolderFontFile[];
  manifestJson: string | null;
  rootVisualFiles: OpenedFolderVisualFile[];
  svgFilesByName: Record<string, string>;
}

export type ParsedFolderWorkspaceResult =
  | {
      bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
      externalVisualEdits: ExternalVisualEditInfo[];
      folderName: string;
      fonts: OpenedFolderFontFile[];
      importedFileCount: number;
      kind: "loaded";
      nodes: NodeDocument[];
      rehydratedFromSourceIds: string[];
      snapshot: PunchSnapshot;
      tier: 1 | 2;
    }
  | {
      folderName: string;
      kind: "empty";
      tier: 3;
    };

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

export const parseFolderWorkspace = async (
  folder: OpenedFolderContents
): Promise<ParsedFolderWorkspaceResult> => {
  const resolveAssetBytes = (relativePath: string) => {
    const normalized = relativePath.replace(/^\.\//, "");
    return folder.assets[normalized] ?? null;
  };

  // Tier 1: Folder contains punchpress.json
  if (folder.manifestJson !== null) {
    const manifest = parseWorkspaceManifest(folder.manifestJson);
    const allNodes: NodeDocument[] = [];
    const bakedVisualsByNodeId = new Map<string, BakedNodeVisual>();
    const externalVisualEdits: ExternalVisualEditInfo[] = [];
    const rehydratedFromSourceIds: string[] = [];

    for (const frame of manifest.frames) {
      const svgText = folder.svgFilesByName[frame.file];
      if (!svgText) {
        allNodes.push({
          background: frame.background,
          height: frame.height,
          id: frame.id,
          locked: frame.locked,
          name: frame.name,
          opacity: 1,
          parentId: ROOT_PARENT_ID,
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: frame.x,
            y: frame.y,
          },
          type: "artboard",
          visible: true,
          width: frame.width,
        });
        continue;
      }

      const parsed = await parseSvgDocument(svgText, {
        frameOverride: frame,
        resolveAssetBytes,
      });

      for (const node of parsed.nodes) {
        allNodes.push(node);
      }
      for (const [id, visual] of parsed.bakedVisualsByNodeId) {
        bakedVisualsByNodeId.set(id, visual);
      }
      externalVisualEdits.push(...parsed.externalVisualEdits);
      rehydratedFromSourceIds.push(...parsed.rehydratedFromSourceIds);
    }

    if (manifest.pasteboard && folder.svgFilesByName[manifest.pasteboard]) {
      const parsedPasteboard = await parseSvgDocument(
        folder.svgFilesByName[manifest.pasteboard],
        { resolveAssetBytes }
      );
      for (const node of parsedPasteboard.nodes) {
        allNodes.push(node);
      }
      for (const [id, visual] of parsedPasteboard.bakedVisualsByNodeId) {
        bakedVisualsByNodeId.set(id, visual);
      }
      externalVisualEdits.push(...parsedPasteboard.externalVisualEdits);
      rehydratedFromSourceIds.push(...parsedPasteboard.rehydratedFromSourceIds);
    }

    let commentRecords: PunchRecord[] = [];
    if (folder.commentsJson) {
      try {
        const parsedComments = JSON.parse(folder.commentsJson) as {
          records?: PunchRecord[];
        };
        if (Array.isArray(parsedComments.records)) {
          commentRecords = parsedComments.records;
        }
      } catch {
        // Ignore malformed comments.json.
      }
    }

    const normalized = normalizeNodesForSchema(
      allNodes as any[]
    ) as NodeDocument[];
    const snapshot = mergeCommentRecordsIntoSnapshot(
      createSnapshotFromNodes(normalized),
      commentRecords
    );

    return {
      bakedVisualsByNodeId,
      externalVisualEdits,
      folderName: folder.folderName,
      fonts: folder.fonts,
      importedFileCount: manifest.frames.length + (manifest.pasteboard ? 1 : 0),
      kind: "loaded",
      nodes: normalized,
      rehydratedFromSourceIds,
      snapshot,
      tier: 1,
    };
  }

  // Tier 3: Empty folder or no supported visual files
  if (folder.rootVisualFiles.length === 0) {
    return {
      folderName: folder.folderName,
      kind: "empty",
      tier: 3,
    };
  }

  // Tier 2: Folder has no punchpress.json, but contains .svg/.png/.jpg files
  const sortedFiles = [...folder.rootVisualFiles].sort((left, right) =>
    left.name.localeCompare(right.name)
  );
  const parsed = await parseMultiFileCanvas({
    assets: folder.assets,
    files: sortedFiles,
    fonts: folder.fonts,
    title: folder.folderName,
  });

  return {
    bakedVisualsByNodeId: parsed.bakedVisualsByNodeId,
    externalVisualEdits: parsed.externalVisualEdits,
    folderName: folder.folderName,
    fonts: parsed.fonts,
    importedFileCount: parsed.importedFileCount,
    kind: "loaded",
    nodes: parsed.nodes,
    rehydratedFromSourceIds: parsed.rehydratedFromSourceIds,
    snapshot: parsed.snapshot,
    tier: 2,
  };
};
