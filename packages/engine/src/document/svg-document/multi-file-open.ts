import {
  type ArtboardNodeDocument,
  createSnapshotFromNodes,
  type NodeDocument,
  normalizeNodesForSchema,
  type PunchSnapshot,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { createId } from "../../nodes/text/model";
import type { BakedNodeVisual } from "../svg-export/export-context";
import type { OpenedFolderFontFile } from "./folder-workspace";
import {
  buildImageFrameNodes,
  collectUniqueProjectFonts,
  deriveDefaultMultiFileTitle,
  getArtboardsHorizontalBounds,
  getSvgIntrinsicSize,
  mergeRemappedParsedMetadata,
  remapNodeIdsWithMap,
  shiftNodesBy,
  stripFileExtension,
} from "./multi-file-open-helpers";
import {
  type ExternalVisualEditInfo,
  parseSvgDocument,
} from "./parse-svg-document";

export const MULTI_FILE_FRAME_GAP = 120;

const LEADING_DOT_SLASH_RE = /^\.\//;

export type OpenedMultiFileItem =
  | {
      assets?: Record<string, Uint8Array>;
      fonts?: OpenedFolderFontFile[];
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

export interface OpenedMultiFileCanvas {
  assets?: Record<string, Uint8Array>;
  files: OpenedMultiFileItem[];
  fonts?: OpenedFolderFontFile[];
  title?: string;
}

export interface ParsedMultiFileCanvasResult {
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  externalVisualEdits: ExternalVisualEditInfo[];
  fonts: OpenedFolderFontFile[];
  importedFileCount: number;
  nodes: NodeDocument[];
  rehydratedFromSourceIds: string[];
  snapshot: PunchSnapshot;
  title: string;
}

export const parseMultiFileCanvas = async (
  input: OpenedMultiFileCanvas
): Promise<ParsedMultiFileCanvasResult> => {
  const allNodes: NodeDocument[] = [];
  const bakedVisualsByNodeId = new Map<string, BakedNodeVisual>();
  const externalVisualEdits: ExternalVisualEditInfo[] = [];
  const rehydratedFromSourceIds: string[] = [];
  const collectedFonts = collectUniqueProjectFonts(input);
  let cursorX = 0;

  for (const file of input.files) {
    const frameName = stripFileExtension(file.name) || "Frame";

    if (file.kind === "image") {
      const { nodes, width } = buildImageFrameNodes(file, frameName, cursorX);
      allNodes.push(...nodes);
      cursorX += width + MULTI_FILE_FRAME_GAP;
      continue;
    }

    const resolveAssetBytes = (relativePath: string) => {
      const normalized = relativePath.replace(LEADING_DOT_SLASH_RE, "");
      return file.assets?.[normalized] ?? input.assets?.[normalized] ?? null;
    };

    const parsed = await parseSvgDocument(file.text, { resolveAssetBytes });
    const parsedArtboards = parsed.nodes.filter(
      (node): node is ArtboardNodeDocument =>
        node.type === "artboard" && node.parentId === ROOT_PARENT_ID
    );

    if (parsed.isPunchPressSvg && parsedArtboards.length >= 1) {
      const bounds = getArtboardsHorizontalBounds(parsedArtboards);
      const dx = cursorX - bounds.minX;
      const dy = -bounds.minY;
      const { idMap, nodes } = remapNodeIdsWithMap(
        shiftNodesBy(parsed.nodes, dx, dy)
      );

      for (const node of nodes) {
        allNodes.push(node);
      }
      mergeRemappedParsedMetadata({
        bakedVisualsByNodeId,
        externalVisualEdits,
        idMap,
        parsed,
        rehydratedFromSourceIds,
      });

      cursorX += bounds.width + MULTI_FILE_FRAME_GAP;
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

    const { idMap, nodes: remapped } = remapNodeIdsWithMap(
      shiftNodesBy(parsed.nodes, cursorX, 0)
    );
    const attached = remapped
      .filter((node) => node.type !== "artboard")
      .map((node) =>
        node.parentId === ROOT_PARENT_ID
          ? ({ ...node, parentId: frameId } as NodeDocument)
          : node
      );

    allNodes.push(frameNode, ...attached);
    mergeRemappedParsedMetadata({
      bakedVisualsByNodeId,
      externalVisualEdits,
      idMap,
      parsed,
      rehydratedFromSourceIds,
    });
    cursorX += width + MULTI_FILE_FRAME_GAP;
  }

  const normalized = normalizeNodesForSchema(
    allNodes as any[]
  ) as NodeDocument[];

  return {
    bakedVisualsByNodeId,
    externalVisualEdits,
    fonts: collectedFonts,
    importedFileCount: input.files.length,
    nodes: normalized,
    rehydratedFromSourceIds,
    snapshot: createSnapshotFromNodes(normalized),
    title: input.title?.trim() || deriveDefaultMultiFileTitle(input.files),
  };
};
