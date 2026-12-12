import type {
  NodeDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import { buildSvgExport } from "../../document/svg-export/svg-export";
import type { Editor } from "../../editor";
import type { NodeRenderGeometry } from "../../nodes/node-capabilities-types";
import { format } from "../../nodes/primitives/math";
import type { RasterRect } from "../../raster/contracts";
import { getTransformedRect } from "./mask-plane";
import {
  getContentGeometry,
  getContentMatrix,
  getContentRegion,
} from "./mask-space";
import { getMaskableNode, type MaskPart } from "./mask-target";
import { getVectorMaskPathData } from "./vector-mask";

// Photoshop thumbnail colors for a vector mask: revealed white, hidden gray.
const VECTOR_REVEALED = "#ffffff";
const VECTOR_HIDDEN = "#808080";

export interface LayerThumbnail {
  // The region the thumbnail shows: document space for content, the mask's
  // space for masks.
  frame: RasterRect;
  // Standalone SVG markup, or null for the layer mask, whose pixels the
  // caller draws from `getMaskPixels` over `frame`.
  svg: string | null;
}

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

// The layer alone, unmasked and unclipped, over its document bounds.
const getContentThumbnail = (
  editor: Editor,
  nodeId: string
): LayerThumbnail | null => {
  const frame = getDocumentFrame(editor, nodeId);

  if (!(frame && frame.width > 0 && frame.height > 0)) {
    return null;
  }

  const subtree = getSubtreeIds(editor, nodeId);
  const nodes: NodeDocument[] = editor.nodes
    .filter((node: NodeDocument) => subtree.has(node.id))
    .map((node: NodeDocument) =>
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

// World bounds, or for a vector drawing child paths (which has none) its
// content region placed in the document.
const getDocumentFrame = (
  editor: Editor,
  nodeId: string
): RasterRect | null => {
  const bounds = editor.getNodeWorldBounds(nodeId);

  if (bounds) {
    return {
      height: bounds.height,
      width: bounds.width,
      x: bounds.minX,
      y: bounds.minY,
    };
  }

  const node = editor.getNode(nodeId);
  const region = node ? getContentRegion(editor, node) : null;

  return (
    node && region && getTransformedRect(getContentMatrix(editor, node), region)
  );
};

const getSubtreeIds = (editor: Editor, nodeId: string) => {
  const ids = new Set<string>();
  const visit = (id: string) => {
    ids.add(id);

    for (const childId of editor.getChildNodeIds(id)) {
      visit(childId);
    }
  };

  visit(nodeId);
  return ids;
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
