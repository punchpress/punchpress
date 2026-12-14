import type { Editor } from "@punchpress/engine";
import { CanvasRasterImage } from "../raster/canvas-raster-image";
import { CanvasAppearanceObjects } from "./canvas-appearance-objects";
import { CanvasEffectOwner } from "./canvas-effect-owner";
import { CanvasFallbackText } from "./canvas-fallback-text";
import type { RenderTreeItem } from "./node-render-tree-types";

type EditorNode = NonNullable<ReturnType<Editor["nodes"]["get"]>>;
type EditorState = ReturnType<Editor["getState"]>;

export const getNodeOpacity = (
  node: { opacity?: number } | null | undefined
) => {
  return typeof node?.opacity === "number" ? node.opacity : 1;
};

const getSvgNodeTransformBounds = (editor: Editor, node: EditorNode) => {
  return editor.nodes.getLocalTransformBounds(node.id);
};

const getSvgNodeTransform = (
  editor: Editor,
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
  return editor.nodes.getSvgMatrixTransform(node, bbox);
};

export const getGroupNodeRenderTree = (
  editor: Editor,
  rootNodeId: string,
  parentNodeId = rootNodeId
): RenderTreeItem[] => {
  return editor.nodes
    .getChildIds(parentNodeId)
    .flatMap((childNodeId): RenderTreeItem[] => {
      const childNode = editor.nodes.get(childNodeId);

      if (!(childNode && editor.nodes.isEffectivelyVisible(childNodeId))) {
        return [];
      }

      if (childNode.type === "group") {
        return [
          {
            children: getGroupNodeRenderTree(editor, rootNodeId, childNode.id),
            key: childNode.id,
            opacity: getNodeOpacity(childNode),
            transform: getSvgNodeTransform(
              editor,
              childNode,
              getSvgNodeTransformBounds(editor, childNode)
            ),
            type: "group",
          },
        ];
      }

      const geometry = editor.nodes.getRenderGeometry(childNode.id);

      const fallbackText = editor.nodes.fonts.getTextFallbackPreview(
        childNode,
        geometry
      );
      if (fallbackText) {
        return [
          {
            ...fallbackText,
            ...editor.appearance.getNodePrimaryPaint(childNode),
            effects: editor.appearance.effects.getLeafPresentation(
              editor.selection.colors.getPaintNode(childNode.id) || childNode,
              geometry ??
                ({
                  bbox:
                    editor.nodes.getRenderFrame(childNode.id)?.bounds ?? null,
                  paths: [],
                  ready: false,
                } as NonNullable<typeof geometry>)
            ),
            key: childNode.id,
            opacity: getNodeOpacity(childNode),
            transform: getSvgNodeTransform(editor, childNode, geometry?.bbox),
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
            transform: getSvgNodeTransform(editor, childNode, geometry.bbox),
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
          effects: editor.appearance.effects.getLeafPresentation(
            editor.selection.colors.getPaintNode(childNode.id) || childNode,
            geometry
          ),
          key: childNode.id,
          objects: editor.appearance.buildObjects(
            editor.selection.colors.getPaintNode(childNode.id),
            geometry
          ),
          opacity: getNodeOpacity(childNode),
          transform: getSvgNodeTransform(editor, childNode, geometry.bbox),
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
  const frame = editor.nodes.getRenderFrame(nodeId);
  const node = editor.nodes.get(nodeId);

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
