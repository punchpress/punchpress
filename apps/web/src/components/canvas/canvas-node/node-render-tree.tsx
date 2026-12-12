import {
  buildAppearanceObjects,
  type Editor,
  format,
  getLeafEffectPresentation,
  getNodeAppearance,
  getNodeLocalMatrix,
  getNodeLocalTransformBounds,
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
  getPrimaryPaint,
} from "@punchpress/engine";
import { CanvasRasterImage } from "../raster/canvas-raster-image";
import { CanvasAppearanceObjects } from "./canvas-appearance-objects";
import { CanvasEffectOwner } from "./canvas-effect-owner";
import { CanvasFallbackText } from "./canvas-fallback-text";
import type { RenderTreeItem } from "./node-render-tree-types";

type EditorNode = NonNullable<ReturnType<Editor["getNode"]>>;
type EditorState = ReturnType<Editor["getState"]>;

export const getNodeOpacity = (
  node: { opacity?: number } | null | undefined
) => {
  return typeof node?.opacity === "number" ? node.opacity : 1;
};

const getSvgNodeTransformBounds = (editor: Editor, node: EditorNode) => {
  return getNodeLocalTransformBounds(editor, node.id);
};

const getSvgNodeTransform = (
  node: EditorNode,
  bbox:
    | {
        height: number;
        maxX: number;
        maxY: number;
        minX: number;
        minY: number;
        width: number;
      }
    | null
    | undefined
) => {
  const x = getNodeX(node) || 0;
  const y = getNodeY(node) || 0;
  const rotation = getNodeRotation(node) || 0;
  const scaleX = getNodeScaleX(node) ?? 1;
  const scaleY = getNodeScaleY(node) ?? 1;

  if (!(bbox && (x || y || rotation || scaleX !== 1 || scaleY !== 1))) {
    return null;
  }

  const matrix = getNodeLocalMatrix(node, bbox);

  return `matrix(${format(matrix.a)} ${format(matrix.b)} ${format(matrix.c)} ${format(matrix.d)} ${format(matrix.e)} ${format(matrix.f)})`;
};

export const getGroupNodeRenderTree = (
  editor: Editor,
  rootNodeId: string,
  parentNodeId = rootNodeId
): RenderTreeItem[] => {
  return editor
    .getChildNodeIds(parentNodeId)
    .flatMap((childNodeId): RenderTreeItem[] => {
      const childNode = editor.getNode(childNodeId);

      if (!(childNode && editor.isNodeEffectivelyVisible(childNodeId))) {
        return [];
      }

      if (childNode.type === "group") {
        return [
          {
            children: getGroupNodeRenderTree(editor, rootNodeId, childNode.id),
            key: childNode.id,
            opacity: getNodeOpacity(childNode),
            transform: getSvgNodeTransform(
              childNode,
              getSvgNodeTransformBounds(editor, childNode)
            ),
            type: "group",
          },
        ];
      }

      const geometry = editor.getNodeRenderGeometry(childNode.id);

      const fallbackText = editor.getTextFallbackPreview(childNode, geometry);
      if (fallbackText) {
        return [
          {
            ...fallbackText,
            ...getPrimaryPaint(getNodeAppearance(childNode)),
            effects: getLeafEffectPresentation(
              editor.getPaintNode(childNode.id) || childNode,
              geometry ??
                ({
                  bbox: editor.getNodeRenderFrame(childNode.id)?.bounds ?? null,
                  paths: [],
                  ready: false,
                } as NonNullable<typeof geometry>)
            ),
            key: childNode.id,
            opacity: getNodeOpacity(childNode),
            transform: getSvgNodeTransform(childNode, geometry?.bbox),
            type: "fallback-text",
          },
        ];
      }

      if (childNode.type === "image" && geometry?.bbox) {
        return [
          {
            baseHeight: childNode.baseHeight,
            baseWidth: childNode.baseWidth,
            baseX: childNode.baseX,
            baseY: childNode.baseY,
            height: childNode.height,
            key: childNode.id,
            nodeId: childNode.id,
            opacity: getNodeOpacity(childNode),
            src: childNode.src ?? "",
            transform: getSvgNodeTransform(childNode, geometry.bbox),
            type: "image",
            width: childNode.width,
          },
        ];
      }

      if (!geometry?.paths?.length) {
        return [];
      }

      return [
        {
          effects: getLeafEffectPresentation(
            editor.getPaintNode(childNode.id) || childNode,
            geometry
          ),
          key: childNode.id,
          objects: buildAppearanceObjects(
            editor.getPaintNode(childNode.id),
            geometry,
            (id) => editor.getPaintNode(id)
          ),
          opacity: getNodeOpacity(childNode),
          transform: getSvgNodeTransform(childNode, geometry.bbox),
          type: "objects",
        },
      ];
    });
};

export const getGroupNodeArtState = (
  editor: Editor,
  state: EditorState,
  nodeId: string
) => {
  const frame = editor.getNodeRenderFrame(nodeId);
  const node = editor.getNode(nodeId);

  if (!(frame?.bounds && node)) {
    return null;
  }

  return {
    bbox: frame.bounds,
    fallbackPaint: null,
    fallbackText: null,
    image: null,
    effects: null,
    isEditing: state.editingNodeId === nodeId,
    isEditingText: false,
    isInteractionProxy: false,
    objects: [],
    // The group's render layer owns its opacity; nested groups inside the
    // surface keep their own SVG opacity boundaries.
    opacity: 1,
    ready: true,
    renderTree: getGroupNodeRenderTree(editor, nodeId),
  };
};

export const CanvasNodeRenderTree = ({
  idPrefix,
  isEditing,
  items,
  renderRootNodeId,
}: {
  idPrefix: string;
  isEditing: boolean;
  items: RenderTreeItem[];
  renderRootNodeId: string;
}) => {
  return items.map((item) => {
    if (item.type === "group") {
      return (
        <g
          key={item.key}
          opacity={item.opacity ?? 1}
          transform={item.transform || undefined}
        >
          <CanvasNodeRenderTree
            idPrefix={idPrefix}
            isEditing={isEditing}
            items={item.children || []}
            renderRootNodeId={renderRootNodeId}
          />
        </g>
      );
    }

    if (item.type === "image") {
      return (
        <g key={item.key} transform={item.transform || undefined}>
          <svg
            aria-hidden="true"
            height={item.height}
            overflow="hidden"
            width={item.width}
            x={0}
            y={0}
          >
            <CanvasRasterImage
              baseHeight={item.baseHeight}
              baseWidth={item.baseWidth}
              baseX={item.baseX}
              baseY={item.baseY}
              height={item.height}
              nodeId={item.nodeId}
              opacity={isEditing ? 0 : (item.opacity ?? 1)}
              renderRootNodeId={renderRootNodeId}
              src={item.src}
              width={item.width}
            />
          </svg>
        </g>
      );
    }

    if (item.type === "fallback-text") {
      const { effects, ...text } = item;

      return (
        <CanvasEffectOwner
          effects={effects}
          idPrefix={`${idPrefix}${item.key}-`}
          key={item.key}
        >
          <CanvasFallbackText {...text} isEditing={isEditing} />
        </CanvasEffectOwner>
      );
    }

    return (
      <g
        key={item.key}
        opacity={isEditing ? 0 : (item.opacity ?? 1)}
        transform={item.transform || undefined}
      >
        <CanvasEffectOwner
          effects={item.effects}
          idPrefix={`${idPrefix}${item.key}-`}
        >
          <CanvasAppearanceObjects
            idPrefix={`${idPrefix}${item.key}-`}
            objects={item.objects}
          />
        </CanvasEffectOwner>
      </g>
    );
  });
};
