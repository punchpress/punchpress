import {
  createPaintIdAllocator,
  serializeSvgElements,
} from "../../appearance/appearance-svg";
import { ARTBOARD_HEIGHT, ARTBOARD_WIDTH } from "../../constants";
import { format } from "../../primitives/math";
import {
  createOutputInkReader,
  getDocumentInkSource,
} from "../../render-tree/output-ink";
import type { ExportContext } from "./export-context";
import { paintChildren } from "./paint-export-tree";

// Serializes `rootId` (one artboard) or, for the document root, everything,
// as SVG in paint order, with `offset` mapping document space to export
// space.
export const buildSvgExport = (
  nodes: readonly any[],
  geometryById: Map<string, any>,
  options: {
    background?: string | null;
    height?: number;
    offsetX?: number;
    offsetY?: number;
    rootId: string;
    width?: number;
  }
) => {
  const width = options.width ?? ARTBOARD_WIDTH;
  const height = options.height ?? ARTBOARD_HEIGHT;
  // A null artboard background is transparent; only a whole-document export
  // (no artboard) paints the stage color.
  const background =
    options.background === undefined ? "#2d2d2d" : options.background;
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const childrenByParent = new Map<string, any[]>();

  for (const node of nodes) {
    const siblings = childrenByParent.get(node.parentId) ?? [];
    siblings.push(node);
    childrenByParent.set(node.parentId, siblings);
  }

  const getNode = (nodeId: string) => nodeById.get(nodeId);
  const inkSource = getDocumentInkSource(nodes, geometryById, getNode);
  const context: ExportContext = {
    geometryById,
    getNode,
    inkSource,
    makeId: createPaintIdAllocator(),
    offsetX: options.offsetX ?? 0,
    offsetY: options.offsetY ?? 0,
    paintChildren: (parentId, current) =>
      paintChildren(childrenByParent.get(parentId) ?? [], current),
    readInk: createOutputInkReader(inkSource),
  };
  const body = [
    background
      ? `<rect width="${format(width)}" height="${format(height)}" fill="${background}"/>`
      : "",
    serializeSvgElements(
      nodeById.has(options.rootId)
        ? paintChildren([nodeById.get(options.rootId)], context)
        : context.paintChildren(options.rootId, context)
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${format(width)}" height="${format(height)}" viewBox="0 0 ${format(width)} ${format(height)}">${body.join("")}</svg>`;
};
