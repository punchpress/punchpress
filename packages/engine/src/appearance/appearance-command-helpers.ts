import type { NodeDocument, PathNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  type AppearanceList,
  isAppearanceLayerIndex,
} from "./appearance-layer-patch";
import type { Appearance, FillLayer, StrokeLayer } from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";
import { getRenderedAppearanceObject } from "./rendered-appearance";

export interface AppearanceSlot {
  index: number;
  list: AppearanceList;
}

const getVectorAggregatePathNodes = (
  editor: Editor,
  nodeId: string
): PathNodeDocument[] => {
  return editor.nodes
    .getChildIds(nodeId)
    .map((childNodeId) => editor.nodes.get(childNodeId))
    .filter((node): node is PathNodeDocument =>
      Boolean(node && node.type === "path")
    );
};

const isVectorAggregateSelection = (editor: Editor, nodeId: string) => {
  const node = editor.nodes.get(nodeId);

  return (
    node?.type === "vector" &&
    editor.tools.pathEditing.getTargetNodeId(nodeId) === nodeId &&
    getVectorAggregatePathNodes(editor, nodeId).length > 1
  );
};

export const getAppearanceTargetNodeIds = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const targetNodeIds: string[] = nodeIds.flatMap((nodeId) => {
    if (isVectorAggregateSelection(editor, nodeId)) {
      return getVectorAggregatePathNodes(editor, nodeId).map((node) => {
        return node.id;
      });
    }

    const targetNodeId =
      editor.tools.pathEditing.getTargetNodeId(nodeId) || nodeId;
    const targetNode = editor.nodes.get(targetNodeId);

    if (targetNode?.type === "vector") {
      return getVectorAggregatePathNodes(editor, targetNodeId).map(
        (node) => node.id
      );
    }

    return [targetNodeId];
  });

  return [...new Set(targetNodeIds)].filter((nodeId) => {
    return editor.selection
      .getNodePropertySupport(nodeId)
      .supports("appearance");
  });
};

export const updateLayers = (
  editor: Editor,
  slot: AppearanceSlot,
  nodeIds: string[],
  update: (
    layer: FillLayer | StrokeLayer,
    nodeId: string
  ) => FillLayer | StrokeLayer | null
) => {
  const nextById = new Map<string, Appearance>();

  for (const nodeId of getAppearanceTargetNodeIds(editor, nodeIds)) {
    const appearance = getNodeAppearance(editor.nodes.get(nodeId));
    const layers = appearance[slot.list];

    if (!isAppearanceLayerIndex(slot.index, layers.length)) {
      continue;
    }

    const next = update(layers[slot.index], nodeId);

    if (next) {
      nextById.set(nodeId, {
        ...appearance,
        [slot.list]: layers.map((layer, index) => {
          return index === slot.index ? next : layer;
        }),
      });
    }
  }

  return applyAppearances(editor, nextById);
};

export const updateAppearances = (
  editor: Editor,
  nodeIds: string[],
  update: (appearance: Appearance) => Appearance | null
) => {
  const nextById = new Map<string, Appearance>();

  for (const nodeId of getAppearanceTargetNodeIds(editor, nodeIds)) {
    const appearance = getNodeAppearance(editor.nodes.get(nodeId));
    const next = update(appearance);

    if (next && next !== appearance) {
      nextById.set(nodeId, next);
    }
  }

  return applyAppearances(editor, nextById);
};

export const applyAppearances = (
  editor: Editor,
  nextById: Map<string, Appearance>
) => {
  if (nextById.size === 0) {
    return false;
  }

  editor.nodes.updateMany([...nextById.keys()], (node: NodeDocument) => {
    return { appearance: nextById.get(node.id) };
  });

  return true;
};

export const getRenderedPaintBox = (editor: Editor, nodeId: string) => {
  return (
    getRenderedAppearanceObject(editor, nodeId)?.paintBox ??
    editor.nodes.getRenderGeometry(nodeId)?.paintBox ??
    null
  );
};
