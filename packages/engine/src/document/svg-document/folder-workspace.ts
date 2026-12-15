import {
  createSnapshotFromNodes,
  encodeDataUrl,
  getMimeTypeForRasterPath,
  type NodeDocument,
  normalizeNodesForSchema,
  parseWorkspaceManifest,
  type PunchRecord,
  type PunchSnapshot,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { parseMultiFileCanvas } from "./multi-file-open";
import {
  type ExternalVisualEditInfo,
  mergeCommentRecordsIntoSnapshot,
  parseSvgDocument,
} from "./parse-svg-document";

export {
  type BuildFolderWorkspaceOptions,
  buildFolderWorkspaceBundle,
  type FolderWorkspaceBundle,
  WORKSPACE_COMMENTS_FILE_NAME,
} from "./build-folder-workspace";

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

export const parseFolderWorkspace = async (
  folder: OpenedFolderContents
): Promise<ParsedFolderWorkspaceResult> => {
  const resolveAssetBytes = (relativePath: string) => {
    const normalized = relativePath.replace(/^\.\//, "");
    return folder.assets[normalized] ?? null;
  };

  const resolveImage = (path: string) => {
    const bytes = resolveAssetBytes(path);
    return bytes instanceof Uint8Array
      ? encodeDataUrl(bytes, getMimeTypeForRasterPath(path))
      : undefined;
  };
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
        resolveImage,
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

    let commentRecords: PunchRecord[] = [];
    if (manifest.pasteboard && folder.svgFilesByName[manifest.pasteboard]) {
      const parsedPasteboard = await parseSvgDocument(
        folder.svgFilesByName[manifest.pasteboard],
        { resolveAssetBytes, resolveImage }
      );
      commentRecords = parsedPasteboard.commentRecords;
      for (const node of parsedPasteboard.nodes) {
        allNodes.push(node);
      }
      for (const [id, visual] of parsedPasteboard.bakedVisualsByNodeId) {
        bakedVisualsByNodeId.set(id, visual);
      }
      externalVisualEdits.push(...parsedPasteboard.externalVisualEdits);
      rehydratedFromSourceIds.push(...parsedPasteboard.rehydratedFromSourceIds);
    }

    if (folder.commentsJson) {
      try {
        const parsedComments = JSON.parse(folder.commentsJson) as {
          records?: PunchRecord[];
        };
        if (Array.isArray(parsedComments.records)) {
          commentRecords = parsedComments.records;
        }
      } catch {
        commentRecords = [];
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

  if (folder.rootVisualFiles.length === 0) {
    return {
      folderName: folder.folderName,
      kind: "empty",
      tier: 3,
    };
  }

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
