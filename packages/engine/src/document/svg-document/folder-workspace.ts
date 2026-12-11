import {
  type ArtboardNodeDocument,
  createRasterAssetId,
  createSnapshotFromNodes,
  decodeDataUrl,
  detectStandaloneFontExtension,
  encodeDataUrl,
  formatAssetRelativePath,
  formatFontRelativePath,
  getLocalFontId,
  type ImageNodeDocument,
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
  sha256Hex,
  slugifyFrameFileName,
  type WorkspaceFrameEntry,
  type WorkspaceManifest,
} from "@punchpress/punch-schema";
import { sniffImage } from "../../import/svg/image-bytes";
import { DEFAULT_SVG_IMPORT_LIMITS, parseSvgXml } from "../../import/svg/parse-xml";
import { readViewBox } from "../../import/svg/svg-viewport";
import { getSubtreeNodeIds } from "../../nodes/node-tree";
import { createId } from "../../nodes/text/model";
import { buildGeometryByIdSafe } from "../export";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { buildSvgExport } from "../svg-export/svg-export";
import {
  type ExternalVisualEditInfo,
  mergeCommentRecordsIntoSnapshot,
  parseSvgDocument,
} from "./parse-svg-document";

export const WORKSPACE_COMMENTS_FILE_NAME = "comments.json";
const TIER2_FRAME_GAP = 120;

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

const collectContentAddressedAssets = async (
  nodes: readonly NodeDocument[]
): Promise<{
  assets: Map<string, Uint8Array>;
  hrefBySrc: Map<string, string>;
}> => {
  const assets = new Map<string, Uint8Array>();
  const hrefBySrc = new Map<string, string>();

  const registerDataUrl = async (src: string | undefined | null) => {
    if (!src || !src.startsWith("data:") || hrefBySrc.has(src)) {
      return;
    }

    const { bytes, mimeType } = decodeDataUrl(src);
    const digest = await sha256Hex(bytes);
    const relativePath = formatAssetRelativePath(digest, mimeType);
    assets.set(relativePath, bytes);
    hrefBySrc.set(src, relativePath);
  };

  for (const node of nodes) {
    if (node.type === "image") {
      await registerDataUrl(node.src);
    }

    if ("mask" in node && node.mask?.src) {
      await registerDataUrl(node.mask.src);
    }

    if (
      (node.type === "image" || node.type === "artboard") &&
      node.selectionChannels
    ) {
      for (const channel of node.selectionChannels) {
        await registerDataUrl(channel.src);
      }
    }
  }

  return { assets, hrefBySrc };
};

const collectContentAddressedFonts = async (
  nodes: readonly NodeDocument[],
  readFontBytes?: BuildFolderWorkspaceOptions["readFontBytes"]
): Promise<{
  fontFilesByFontId: Map<string, string>;
  fonts: Map<string, Uint8Array>;
}> => {
  const fonts = new Map<string, Uint8Array>();
  const fontFilesByFontId = new Map<string, string>();

  if (!readFontBytes) {
    return { fontFilesByFontId, fonts };
  }

  const seenFontIds = new Set<string>();

  for (const node of nodes) {
    if (node.type !== "text") {
      continue;
    }

    const fontId = getLocalFontId(node.font);
    if (seenFontIds.has(fontId)) {
      continue;
    }
    seenFontIds.add(fontId);

    const rawBytes = await readFontBytes(node.font).catch(() => null);
    if (!rawBytes) {
      continue;
    }

    const bytes = new Uint8Array(rawBytes);
    const extension = detectStandaloneFontExtension(bytes);

    // Explicitly skip .ttc collections and non-standalone font containers.
    if (!extension) {
      continue;
    }

    const digest = await sha256Hex(bytes);
    const relativePath = formatFontRelativePath(digest, extension);
    fonts.set(relativePath, bytes);
    fontFilesByFontId.set(fontId, relativePath);
  }

  return { fontFilesByFontId, fonts };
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
    const pasteboardNodes = nodes.filter((node) => looseSubtreeIds.has(node.id));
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

const stripFileExtension = (fileName: string) => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
};

const shiftNodesBy = (
  nodes: readonly NodeDocument[],
  dx: number,
  dy: number
): NodeDocument[] => {
  if (dx === 0 && dy === 0) {
    return [...nodes];
  }

  return nodes.map((node) => {
    if (node.type === "empty") {
      return node;
    }

    const shiftMaskPlacement = <T extends { placement?: any } | null | undefined>(
      mask: T
    ): T => {
      if (!mask?.placement) {
        return mask;
      }

      return {
        ...mask,
        placement: [
          mask.placement[0],
          mask.placement[1],
          mask.placement[2],
          mask.placement[3],
          mask.placement[4] + dx,
          mask.placement[5] + dy,
        ],
      };
    };

    const nextMask =
      "mask" in node && node.mask
        ? { mask: shiftMaskPlacement(node.mask) }
        : {};
    const nextVectorMask =
      "vectorMask" in node && node.vectorMask
        ? { vectorMask: shiftMaskPlacement(node.vectorMask) }
        : {};

    if (node.type === "group" || node.type === "vector") {
      return {
        ...node,
        ...nextMask,
        ...nextVectorMask,
      } as NodeDocument;
    }

    return {
      ...node,
      ...nextMask,
      ...nextVectorMask,
      transform: {
        ...node.transform,
        x: node.transform.x + dx,
        y: node.transform.y + dy,
      },
    } as NodeDocument;
  });
};

const remapNodeIds = (nodes: readonly NodeDocument[]): NodeDocument[] => {
  const idMap = new Map<string, string>();
  for (const node of nodes) {
    idMap.set(node.id, createId());
  }

  return nodes.map((node) => ({
    ...node,
    id: idMap.get(node.id) ?? node.id,
    parentId:
      node.parentId === ROOT_PARENT_ID
        ? ROOT_PARENT_ID
        : (idMap.get(node.parentId) ?? node.parentId),
  })) as NodeDocument[];
};

const getSvgIntrinsicSize = (svgText: string) => {
  const parsed = parseSvgXml(svgText, DEFAULT_SVG_IMPORT_LIMITS);
  if ("error" in parsed) {
    return { height: 1000, width: 1000 };
  }

  const viewBox = readViewBox(parsed.root);
  const rawW = Number(parsed.root.getAttribute("width"));
  const rawH = Number(parsed.root.getAttribute("height"));
  const width =
    Number.isFinite(rawW) && rawW > 0
      ? rawW
      : viewBox && viewBox.width > 0
        ? viewBox.width
        : 1000;
  const height =
    Number.isFinite(rawH) && rawH > 0
      ? rawH
      : viewBox && viewBox.height > 0
        ? viewBox.height
        : 1000;

  return { height, width };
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
      importedFileCount:
        manifest.frames.length + (manifest.pasteboard ? 1 : 0),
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
  const allNodes: NodeDocument[] = [];
  const bakedVisualsByNodeId = new Map<string, BakedNodeVisual>();
  const externalVisualEdits: ExternalVisualEditInfo[] = [];
  const rehydratedFromSourceIds: string[] = [];
  let cursorX = 0;

  for (const file of sortedFiles) {
    const frameName = stripFileExtension(file.name) || "Frame";

    if (file.kind === "image") {
      const sniffed = sniffImage(file.bytes, file.mimeType);
      const width = sniffed.kind === "raster" ? sniffed.width : 1000;
      const height = sniffed.kind === "raster" ? sniffed.height : 1000;
      const mimeType =
        sniffed.kind === "raster" ? sniffed.mimeType : file.mimeType;
      const frameId = createId();
      const imageId = createId();
      const src = encodeDataUrl(file.bytes, mimeType);

      const frameNode: ArtboardNodeDocument = {
        background: null,
        height,
        id: frameId,
        locked: false,
        name: frameName,
        opacity: 1,
        parentId: ROOT_PARENT_ID,
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: cursorX,
          y: 0,
        },
        type: "artboard",
        visible: true,
        width,
      };
      const imageNode: ImageNodeDocument = {
        assetId: createRasterAssetId(imageId),
        baseHeight: height,
        baseWidth: width,
        baseX: 0,
        baseY: 0,
        height,
        id: imageId,
        mimeType,
        name: frameName,
        opacity: 1,
        parentId: frameId,
        pixelHeight: height,
        pixelWidth: width,
        src,
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: cursorX,
          y: 0,
        },
        type: "image",
        visible: true,
        width,
      };

      allNodes.push(frameNode, imageNode);
      cursorX += width + TIER2_FRAME_GAP;
      continue;
    }

    const parsed = await parseSvgDocument(file.text, { resolveAssetBytes });
    const parsedArtboards = parsed.nodes.filter(
      (node): node is ArtboardNodeDocument => node.type === "artboard"
    );

    if (parsedArtboards.length === 1 && parsed.isPunchPressSvg) {
      const sourceFrame = parsedArtboards[0];
      const dx = cursorX - sourceFrame.transform.x;
      const dy = -sourceFrame.transform.y;
      const shifted = remapNodeIds(shiftNodesBy(parsed.nodes, dx, dy));
      for (const node of shifted) {
        allNodes.push(node);
      }
      externalVisualEdits.push(...parsed.externalVisualEdits);
      rehydratedFromSourceIds.push(...parsed.rehydratedFromSourceIds);
      cursorX += sourceFrame.width + TIER2_FRAME_GAP;
      continue;
    }

    const { height, width } = getSvgIntrinsicSize(file.text);
    const frameId = createId();
    const frameNode: ArtboardNodeDocument = {
      background: "#ffffff",
      height,
      id: frameId,
      locked: false,
      name: frameName,
      opacity: 1,
      parentId: ROOT_PARENT_ID,
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: cursorX,
        y: 0,
      },
      type: "artboard",
      visible: true,
      width,
    };

    const remapped = remapNodeIds(shiftNodesBy(parsed.nodes, cursorX, 0)).map(
      (node) =>
        node.parentId === ROOT_PARENT_ID && node.type !== "artboard"
          ? ({ ...node, parentId: frameId } as NodeDocument)
          : node
    );

    allNodes.push(frameNode, ...remapped.filter((n) => n.type !== "artboard"));
    cursorX += width + TIER2_FRAME_GAP;
  }

  const normalized = normalizeNodesForSchema(
    allNodes as any[]
  ) as NodeDocument[];

  return {
    bakedVisualsByNodeId,
    externalVisualEdits,
    folderName: folder.folderName,
    fonts: folder.fonts,
    importedFileCount: sortedFiles.length,
    kind: "loaded",
    nodes: normalized,
    rehydratedFromSourceIds,
    snapshot: createSnapshotFromNodes(normalized),
    tier: 2,
  };
};
