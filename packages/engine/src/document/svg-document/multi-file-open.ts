import {
  type ArtboardNodeDocument,
  createRasterAssetId,
  createSnapshotFromNodes,
  encodeDataUrl,
  type ImageNodeDocument,
  type NodeDocument,
  normalizeNodesForSchema,
  type PunchSnapshot,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { sniffImage } from "../../import/svg/image-bytes";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  parseSvgXml,
} from "../../import/svg/parse-xml";
import { readViewBox } from "../../import/svg/svg-viewport";
import { createId } from "../../nodes/text/model";
import type { BakedNodeVisual } from "../svg-export/export-context";
import type { OpenedFolderFontFile } from "./folder-workspace";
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

const collectUniqueProjectFonts = (
  input: OpenedMultiFileCanvas
): OpenedFolderFontFile[] => {
  const uniqueFonts: OpenedFolderFontFile[] = [];
  const seenKeys = new Set<string>();

  const addFont = (font: OpenedFolderFontFile) => {
    const key = `${font.relativePath}:${font.bytes.byteLength}`;
    if (seenKeys.has(key)) {
      return;
    }
    seenKeys.add(key);
    uniqueFonts.push(font);
  };

  for (const font of input.fonts ?? []) {
    addFont(font);
  }

  for (const file of input.files) {
    if (file.kind === "svg" && file.fonts) {
      for (const font of file.fonts) {
        addFont(font);
      }
    }
  }

  return uniqueFonts;
};

const buildImageFrameNodes = (
  file: Extract<OpenedMultiFileItem, { kind: "image" }>,
  frameName: string,
  cursorX: number
) => {
  const sniffed = sniffImage(file.bytes, file.mimeType);
  const width = sniffed.kind === "raster" ? sniffed.width : 1000;
  const height = sniffed.kind === "raster" ? sniffed.height : 1000;
  const mimeType = sniffed.kind === "raster" ? sniffed.mimeType : file.mimeType;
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

  return { nodes: [frameNode, imageNode] as NodeDocument[], width };
};

const getArtboardsHorizontalBounds = (
  artboards: readonly ArtboardNodeDocument[]
) => {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;

  for (const artboard of artboards) {
    minX = Math.min(minX, artboard.transform.x);
    minY = Math.min(minY, artboard.transform.y);
    maxX = Math.max(maxX, artboard.transform.x + artboard.width);
  }

  return {
    minX,
    minY,
    width: Math.max(1, maxX - minX),
  };
};

const mergeRemappedParsedMetadata = ({
  bakedVisualsByNodeId,
  externalVisualEdits,
  idMap,
  parsed,
  rehydratedFromSourceIds,
}: {
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  externalVisualEdits: ExternalVisualEditInfo[];
  idMap: Map<string, string>;
  parsed: Awaited<ReturnType<typeof parseSvgDocument>>;
  rehydratedFromSourceIds: string[];
}) => {
  for (const [oldId, visual] of parsed.bakedVisualsByNodeId) {
    bakedVisualsByNodeId.set(idMap.get(oldId) ?? oldId, visual);
  }
  for (const edit of parsed.externalVisualEdits) {
    externalVisualEdits.push({
      ...edit,
      nodeId: idMap.get(edit.nodeId) ?? edit.nodeId,
    });
  }
  for (const sourceId of parsed.rehydratedFromSourceIds) {
    rehydratedFromSourceIds.push(idMap.get(sourceId) ?? sourceId);
  }
};

const stripFileExtension = (fileName: string) => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
};

const deriveDefaultMultiFileTitle = (files: readonly OpenedMultiFileItem[]) => {
  if (files.length === 0) {
    return "Untitled";
  }

  const firstBase = stripFileExtension(files[0].name) || "Untitled";
  if (files.length === 1) {
    return firstBase;
  }

  return `${firstBase} + ${files.length - 1} more`;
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

    const shiftMaskPlacement = <
      T extends { placement?: any } | null | undefined,
    >(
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

const remapNodeIdsWithMap = (
  nodes: readonly NodeDocument[]
): { idMap: Map<string, string>; nodes: NodeDocument[] } => {
  const idMap = new Map<string, string>();
  for (const node of nodes) {
    idMap.set(node.id, createId());
  }

  const remapped = nodes.map((node) => ({
    ...node,
    id: idMap.get(node.id) ?? node.id,
    parentId:
      node.parentId === ROOT_PARENT_ID
        ? ROOT_PARENT_ID
        : (idMap.get(node.parentId) ?? node.parentId),
  })) as NodeDocument[];

  return { idMap, nodes: remapped };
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
