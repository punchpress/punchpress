import type { Editor } from "@punchpress/engine";

interface PixelGridStrokeWidthOptions {
  devicePixelRatio: number;
}

interface PixelGridSampleSize {
  height: number;
  width: number;
}

interface PixelGridPlaneNode {
  baseHeight?: number;
  baseWidth?: number;
  baseX?: number;
  baseY?: number;
}

export const getPixelGridPlane = (
  node: PixelGridPlaneNode,
  sampleSize: PixelGridSampleSize
) => ({
  cellHeight:
    (node.baseHeight ?? sampleSize.height) / Math.max(1, sampleSize.height),
  cellWidth:
    (node.baseWidth ?? sampleSize.width) / Math.max(1, sampleSize.width),
  originX: node.baseX ?? 0,
  originY: node.baseY ?? 0,
});

type EditorNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;

export const getPixelGridPreviewNode = <T extends EditorNode>(
  node: T,
  preview: Editor["selection"]["preview"]["drag"]
): T => {
  if (!preview?.nodeIds?.includes(node.id)) {
    return node;
  }

  const existingTransform =
    "transform" in node && node.transform ? node.transform : undefined;

  if (preview.resize?.nodeUpdate) {
    const updateTransform =
      typeof preview.resize.nodeUpdate.transform === "object" &&
      preview.resize.nodeUpdate.transform !== null
        ? preview.resize.nodeUpdate.transform
        : {};

    return {
      ...node,
      ...preview.resize.nodeUpdate,
      transform: {
        ...existingTransform,
        ...updateTransform,
      },
    };
  }

  if (
    typeof preview.resize?.scale === "number" &&
    Number.isFinite(preview.resize.scale) &&
    preview.resize.anchorCanvas
  ) {
    if (
      preview.effectiveNodeIdSet &&
      !preview.effectiveNodeIdSet.has(node.id)
    ) {
      return node;
    }

    const scale = preview.resize.scale;
    const anchor = preview.resize.anchorCanvas;
    const nodeWidth =
      "width" in node && typeof node.width === "number" ? node.width : 0;
    const nodeHeight =
      "height" in node && typeof node.height === "number" ? node.height : 0;
    const centerX = (existingTransform?.x || 0) + nodeWidth / 2;
    const centerY = (existingTransform?.y || 0) + nodeHeight / 2;

    return {
      ...node,
      transform: {
        ...existingTransform,
        scaleX: (existingTransform?.scaleX ?? 1) * scale,
        scaleY: (existingTransform?.scaleY ?? 1) * scale,
        x: anchor.x + (centerX - anchor.x) * scale - nodeWidth / 2,
        y: anchor.y + (centerY - anchor.y) * scale - nodeHeight / 2,
      },
    };
  }

  if (!preview.delta) {
    return node;
  }

  return {
    ...node,
    transform: {
      ...existingTransform,
      x: (existingTransform?.x || 0) + preview.delta.x,
      y: (existingTransform?.y || 0) + preview.delta.y,
    },
  };
};

export const getPixelGridStrokeWidths = ({
  devicePixelRatio,
}: PixelGridStrokeWidthOptions) => {
  const physicalScale = Math.max(devicePixelRatio, 0.001);

  return {
    horizontal: 1 / physicalScale,
    vertical: 1 / physicalScale,
  };
};
