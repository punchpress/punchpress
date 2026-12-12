import {
  type ArtboardNodeDocument,
  createRasterAssetId,
  encodeDataUrl,
  type ImageNodeDocument,
  type NodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { createId } from "../../nodes/text/model";
import { sniffImage } from "../import/svg/image-bytes";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  parseSvgXml,
} from "../import/svg/parse-xml";
import { readViewBox } from "../import/svg/svg-viewport";
import type { BakedNodeVisual } from "../svg-export/export-context";
import type { OpenedFolderFontFile } from "./folder-workspace";
import type {
  OpenedMultiFileCanvas,
  OpenedMultiFileItem,
} from "./multi-file-open";
import type {
  ExternalVisualEditInfo,
  parseSvgDocument,
} from "./parse-svg-document";

export const collectUniqueProjectFonts = (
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

export const buildImageFrameNodes = (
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

export const getArtboardsHorizontalBounds = (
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

export const mergeRemappedParsedMetadata = ({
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

export const stripFileExtension = (fileName: string) => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
};

export const deriveDefaultMultiFileTitle = (
  files: readonly OpenedMultiFileItem[]
) => {
  if (files.length === 0) {
    return "Untitled";
  }

  const firstBase = stripFileExtension(files[0].name) || "Untitled";
  if (files.length === 1) {
    return firstBase;
  }

  return `${firstBase} + ${files.length - 1} more`;
};

export const shiftNodesBy = (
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

export const remapNodeIdsWithMap = (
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

export const getSvgIntrinsicSize = (svgText: string) => {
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
