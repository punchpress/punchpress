import {
  type ImageNodeDocument,
  type NodeDocument,
  ROOT_PARENT_ID,
  type VectorMaskDocument,
} from "@punchpress/punch-schema";
import {
  getContentGeometry,
  getContentMatrix,
  getContentRegion,
  getMaskableNode,
  getTransformedRect,
  getVectorMaskPathData,
  type MaskPart,
} from "../appearance";
import type { Editor } from "../editor";
import { format } from "../math";
import type { NodeRenderGeometry } from "../nodes";
import type { RasterRect } from "../raster";
import { buildSvgExport } from "./svg-export/svg-export";

const VECTOR_REVEALED = "#ffffff";
const VECTOR_HIDDEN = "#808080";

export interface LayerThumbnail {
  frame: RasterRect;
  svg: string | null;
}

export const getDocumentThumbnail = (
  editor: Editor,
  previewImage: (node: ImageNodeDocument) => ImageNodeDocument
) => {
  const roots = editor.nodes.all.filter(
    (node: NodeDocument) =>
      node.parentId === ROOT_PARENT_ID && node.visible !== false
  );
  const populated = (node: NodeDocument) =>
    node.type === "artboard" &&
    editor.nodes
      .getChildIds(node.id)
      .some((id: string) => editor.nodes.isEffectivelyVisible(id));
  const board =
    roots.find(
      (node) =>
        node.id === editor.document.design.coverFrameId && populated(node)
    ) ?? roots.find(populated);
  const targets = board
    ? [board]
    : roots.filter((node: NodeDocument) => node.type !== "artboard");
  if (!targets.length) return null;

  const bounds = editor.selection.getBounds(
    targets.map((node: NodeDocument) => node.id)
  );
  if (!bounds || bounds.width <= 0 || bounds.height <= 0) return null;

  const ids = new Set<string>();
  for (const root of targets) collectSubtree(editor, root.id, ids);
  const nodes: NodeDocument[] = editor.nodes.all
    .filter((node: NodeDocument) => ids.has(node.id))
    .map((node: NodeDocument) =>
      node.type === "image" ? previewImage(node) : node
    );
  const geometry = new Map(
    nodes.map((node) => [node.id, getContentGeometry(editor, node.id)])
  );
  return buildSvgExport(nodes, geometry, {
    background: board?.type === "artboard" ? board.background : null,
    fallbackVisuals: editor.bakedVisualsByNodeId,
    height: bounds.height,
    width: bounds.width,
    offsetX: bounds.minX,
    offsetY: bounds.minY,
    rootId: ROOT_PARENT_ID,
  });
};

export const getLayerThumbnail = (
  editor: Editor,
  nodeId: string,
  part: MaskPart
): LayerThumbnail | null => {
  if (part === "content") {
    return getContentThumbnail(editor, nodeId);
  }

  const node = getMaskableNode(editor, nodeId);
  const frame = node?.[part] ? getContentRegion(editor, node) : null;

  if (!(node && frame)) {
    return null;
  }

  return {
    frame,
    svg:
      part === "vectorMask" && node.vectorMask
        ? getVectorMaskSvg(node.vectorMask, frame)
        : null,
  };
};

const MAX_CONTENT_THUMBNAIL_NODES = 400;

const getContentThumbnail = (
  editor: Editor,
  nodeId: string
): LayerThumbnail | null => {
  const frame = getDocumentFrame(editor, nodeId);

  if (!(frame && frame.width > 0 && frame.height > 0)) {
    return null;
  }

  const collected = collectSubtreeNodes(
    editor,
    nodeId,
    MAX_CONTENT_THUMBNAIL_NODES
  );

  if (!collected) {
    return { frame, svg: null };
  }

  const nodes = collected.map((node) =>
    node.id === nodeId
      ? ({
          ...node,
          clipped: false,
          mask: null,
          vectorMask: null,
          visible: true,
        } as NodeDocument)
      : node
  );
  const geometryById = new Map<string, NodeRenderGeometry | null>(
    nodes.map((node) => [node.id, getContentGeometry(editor, node.id)])
  );
  return {
    frame,
    svg: buildSvgExport(nodes, geometryById, {
      background: null,
      height: frame.height,
      offsetX: frame.x,
      offsetY: frame.y,
      rootId: nodeId,
      width: frame.width,
    }),
  };
};

const getDocumentFrame = (
  editor: Editor,
  nodeId: string
): RasterRect | null => {
  const bounds = editor.nodes.getWorldBounds(nodeId);

  if (bounds) {
    return {
      height: bounds.height,
      width: bounds.width,
      x: bounds.minX,
      y: bounds.minY,
    };
  }

  const node = editor.nodes.get(nodeId);
  const region = node ? getContentRegion(editor, node) : null;

  return (
    node && region && getTransformedRect(getContentMatrix(editor, node), region)
  );
};

const collectSubtree = (editor: Editor, nodeId: string, ids: Set<string>) => {
  ids.add(nodeId);
  for (const childId of editor.nodes.getChildIds(nodeId)) {
    collectSubtree(editor, childId, ids);
  }
};

const collectSubtreeNodes = (
  editor: Editor,
  rootId: string,
  maxNodes: number
): NodeDocument[] | null => {
  const collected: NodeDocument[] = [];
  const visit = (currentId: string): boolean => {
    const node = editor.nodes.get(currentId);

    if (!node) {
      return true;
    }

    collected.push(node);

    if (collected.length > maxNodes) {
      return false;
    }

    for (const childId of editor.nodes.getChildIds(currentId)) {
      if (!visit(childId)) {
        return false;
      }
    }

    return true;
  };

  return visit(rootId) ? collected : null;
};

const getVectorMaskSvg = (
  vectorMask: VectorMaskDocument,
  frame: RasterRect
) => {
  const [outside, inside] = vectorMask.invert
    ? [VECTOR_REVEALED, VECTOR_HIDDEN]
    : [VECTOR_HIDDEN, VECTOR_REVEALED];
  const viewBox = [frame.x, frame.y, frame.width, frame.height]
    .map(format)
    .join(" ");
  const path =
    vectorMask.contours.length > 0
      ? `<path d="${getVectorMaskPathData(vectorMask.contours)}" fill="${inside}" fill-rule="${vectorMask.fillRule}"/>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"><rect x="${format(frame.x)}" y="${format(frame.y)}" width="${format(frame.width)}" height="${format(frame.height)}" fill="${outside}"/>${path}</svg>`;
};
