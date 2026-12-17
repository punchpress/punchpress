import type {
  Editor,
  RasterPixelFootprintOptions,
  RasterRect,
} from "@punchpress/engine";
import { multiplyMatrix2D } from "@/lib/math";
import { getPixelGridPreviewNode } from "../canvas-pixel-grid-math";

const LOCAL_BOUNDS = {
  height: 0,
  maxX: 0,
  maxY: 0,
  minX: 0,
  minY: 0,
  width: 0,
};

interface RasterPresentationFootprintOptions extends Omit<
  RasterPixelFootprintOptions,
  "scaleX" | "scaleY"
> {
  nodeId: string;
  renderRootNodeId?: string;
}

export const getRestingRasterViewport = (
  editor: Editor,
  layer: { nodeId: string; width: number; height: number },
  source: RasterRect,
  display: RasterRect
) => {
  const { nodeId, width, height } = layer;
  const content = { x: 0, y: 0, width, height };
  if (editor.raster.hasCrop(nodeId)) return content;

  const sourceFitsLayer =
    source.x >= 0 &&
    source.y >= 0 &&
    source.x + source.width <= width &&
    source.y + source.height <= height;
  if (sourceFitsLayer) return display;

  const plane = editor.raster.getWritableBounds(nodeId);
  const epsilon = 1e-6;
  return plane &&
    Math.abs(plane.x - source.x) < epsilon &&
    Math.abs(plane.y - source.y) < epsilon &&
    Math.abs(plane.width - source.width) < epsilon &&
    Math.abs(plane.height - source.height) < epsilon
    ? display
    : content;
};

export const getRasterPresentationNode = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);
  const preview = editor.selection.preview.drag;

  return node && preview?.resize?.nodeUpdate
    ? getPixelGridPreviewNode(node, preview)
    : node;
};

export const getRasterRenderScale = (
  editor: Editor,
  nodeId: string,
  renderRootNodeId = nodeId
) => {
  let node = editor.nodes.get(nodeId);
  const presentationNode = node
    ? getRasterPresentationNode(editor, node.id)
    : null;

  if (!presentationNode) {
    return { x: 1, y: 1 };
  }

  const renderChain = [presentationNode];

  while (node && node.id !== renderRootNodeId) {
    const parent =
      node.parentId && node.parentId !== "root"
        ? editor.nodes.get(node.parentId)
        : null;

    if (parent?.type !== "group") {
      break;
    }

    node = parent;
    const parentPresentationNode = getRasterPresentationNode(editor, node.id);
    if (parentPresentationNode) {
      renderChain.unshift(parentPresentationNode);
    }
  }

  if (node?.id !== renderRootNodeId) {
    renderChain.splice(0, renderChain.length - 1);
  }

  const matrix = renderChain.reduce(
    (currentMatrix, renderNode) =>
      multiplyMatrix2D(
        currentMatrix,
        editor.nodes.getLocalMatrix(renderNode, LOCAL_BOUNDS)
      ),
    { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }
  );

  const previewScale = getRenderSurfacePreviewScale(
    editor.selection.preview.drag,
    renderRootNodeId
  );

  return {
    x: Math.hypot(matrix.a, matrix.b) * previewScale,
    y: Math.hypot(matrix.c, matrix.d) * previewScale,
  };
};

export const getRasterPresentationFootprint = (
  editor: Editor,
  {
    displayedHeight,
    displayedWidth,
    nodeId,
    renderRootNodeId = nodeId,
    sampleHeight,
    sampleWidth,
    zoom,
  }: RasterPresentationFootprintOptions
) => {
  const scale = getRasterRenderScale(editor, nodeId, renderRootNodeId);

  return editor.raster.getPixelFootprint({
    displayedHeight,
    displayedWidth,
    sampleHeight,
    sampleWidth,
    scaleX: scale.x,
    scaleY: scale.y,
    zoom,
  });
};

const getRenderSurfacePreviewScale = (
  preview: Editor["selection"]["preview"]["drag"],
  renderRootNodeId: string
) => {
  const scale = preview?.resize?.scale;

  if (!(
    typeof scale === "number" &&
    Number.isFinite(scale) &&
    (preview?.nodeIds?.includes(renderRootNodeId) ||
      preview?.effectiveNodeIdSet?.has(renderRootNodeId))
  )) {
    return 1;
  }

  return Math.abs(scale);
};
