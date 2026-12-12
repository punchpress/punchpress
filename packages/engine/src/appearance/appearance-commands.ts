import {
  appearanceSchema,
  MAX_APPEARANCE_LAYERS,
  type NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { supportsNodeProperty } from "../nodes/node-property-support";
import {
  getVectorAggregatePropertyNodes,
  isVectorAggregatePropertySelection,
} from "../selection/inspection/selection-properties";
import {
  type AppearanceList,
  applyLayerPatch,
  clampUnitOpacity,
  isAppearanceLayerIndex,
  type LayerPatch,
} from "./appearance-layer-patch";
import {
  createLayerId,
  createSolidFill,
  createSolidStroke,
} from "./appearance-layers";
import type {
  Appearance,
  FillLayer,
  Paint,
  StrokeLayer,
} from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";
import { convertPaint, getGradientAngle, rotateGradientTo } from "./paint";
import { getRenderedAppearanceObject } from "./rendered-appearance";

export type { AppearanceList } from "./appearance-layer-patch";

export interface AppearanceSlot {
  index: number;
  list: AppearanceList;
}

// Paint commands target the nodes that own stacks: a selected vector routes to
// its child paths, and path editing routes to the edited path.
export const getAppearanceTargetNodeIds = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const targetNodeIds: string[] = nodeIds.flatMap((nodeId) => {
    if (isVectorAggregatePropertySelection(editor, nodeId)) {
      return getVectorAggregatePropertyNodes(editor, nodeId).map((node) => {
        return node.id;
      });
    }

    const targetNodeId = editor.getPathEditingTargetNodeId(nodeId) || nodeId;
    const targetNode = editor.getNode(targetNodeId);

    if (targetNode?.type === "vector") {
      return getVectorAggregatePropertyNodes(editor, targetNodeId).map(
        (node) => node.id
      );
    }

    return [targetNodeId];
  });

  return [...new Set(targetNodeIds)].filter((nodeId) => {
    return supportsNodeProperty(editor.getNode(nodeId), "appearance");
  });
};

export const addFill = (
  editor: Editor,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateAppearances(editor, nodeIds, (appearance) => {
    if (appearance.fills.length >= MAX_APPEARANCE_LAYERS) {
      return null;
    }

    const topFill = appearance.fills.at(-1);
    const id = createLayerId(appearance, "fill");
    // A new fill copies the top fill's paint (solid or gradient).
    const layer = topFill
      ? { ...topFill, enabled: true, id }
      : createSolidFill("#000000", id);

    return layer
      ? { ...appearance, fills: [...appearance.fills, layer] }
      : null;
  });
};

export const addStroke = (
  editor: Editor,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateAppearances(editor, nodeIds, (appearance) => {
    if (appearance.strokes.length >= MAX_APPEARANCE_LAYERS) {
      return null;
    }

    const layer = createSolidStroke("#000000", 2, {
      id: createLayerId(appearance, "stroke"),
    });

    return layer
      ? { ...appearance, strokes: [...appearance.strokes, layer] }
      : null;
  });
};

export const updateAppearanceLayer = (
  editor: Editor,
  slot: AppearanceSlot,
  patch: LayerPatch,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateAppearances(editor, nodeIds, (appearance) => {
    const layer = isAppearanceLayerIndex(
      slot.index,
      appearance[slot.list].length
    )
      ? appearance[slot.list][slot.index]
      : null;

    if (!layer) {
      return null;
    }

    const nextLayer = applyLayerPatch(slot.list, layer, patch);

    return nextLayer
      ? {
          ...appearance,
          [slot.list]: appearance[slot.list].map((current, index) => {
            return index === slot.index ? nextLayer : current;
          }),
        }
      : null;
  });
};

export const removeAppearanceLayer = (
  editor: Editor,
  slot: AppearanceSlot,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateAppearances(editor, nodeIds, (appearance) => {
    if (!isAppearanceLayerIndex(slot.index, appearance[slot.list].length)) {
      return null;
    }

    return {
      ...appearance,
      [slot.list]: appearance[slot.list].filter((_layer, index) => {
        return index !== slot.index;
      }),
    };
  });
};

export const moveAppearanceLayer = (
  editor: Editor,
  slot: AppearanceSlot,
  toIndex: number,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateAppearances(editor, nodeIds, (appearance) => {
    const length = appearance[slot.list].length;

    if (!(
      isAppearanceLayerIndex(slot.index, length) &&
      isAppearanceLayerIndex(toIndex, length)
    )) {
      return null;
    }

    const layers = [...appearance[slot.list]];
    const [layer] = layers.splice(slot.index, 1);

    layers.splice(toIndex, 0, layer);

    return toIndex === slot.index
      ? null
      : { ...appearance, [slot.list]: layers };
  });
};

// Switches a layer between solid and linear paint (see convertPaint): solid →
// linear fades the color out left to right; linear → solid keeps the first
// stop and folds its opacity into the layer.
export const setPaintKind = (
  editor: Editor,
  slot: AppearanceSlot,
  kind: Paint["kind"],
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateLayers(editor, slot, nodeIds, (layer) => {
    const converted = convertPaint(layer.paint, kind);

    return converted.paint === layer.paint
      ? null
      : {
          ...layer,
          opacity: clampUnitOpacity(
            layer.opacity * converted.opacityScale,
            0,
            1
          ),
          paint: converted.paint,
        };
  });
};

// Points a linear gradient along `angle` degrees in each node's own units
// (0 = left to right, 90 = top to bottom), measured through its paint box.
export const setGradientAngle = (
  editor: Editor,
  slot: AppearanceSlot,
  angle: number,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  if (!Number.isFinite(angle)) {
    return false;
  }

  return updateLayers(editor, slot, nodeIds, (layer, nodeId) => {
    const box = getRenderedPaintBox(editor, nodeId);

    return layer.paint.kind === "linear-gradient" && box
      ? { ...layer, paint: rotateGradientTo(layer.paint, angle, box) }
      : null;
  });
};

// The first gradient target's angle, for display.
export const getAppearanceGradientAngle = (
  editor: Editor,
  slot: AppearanceSlot,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  for (const nodeId of getAppearanceTargetNodeIds(editor, nodeIds)) {
    const layer = getNodeAppearance(editor.getNode(nodeId))[slot.list][
      slot.index
    ];
    const box =
      layer?.paint.kind === "linear-gradient"
        ? getRenderedPaintBox(editor, nodeId)
        : null;

    if (layer?.paint.kind === "linear-gradient" && box) {
      return getGradientAngle(layer.paint, box);
    }
  }

  return null;
};

// Replaces whole stacks (automation, paste style, resolving mixed stacks).
// The input must validate; each node keeps the given layer ids.
export const setAppearance = (
  editor: Editor,
  appearance: Appearance,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  const result = appearanceSchema.safeParse(appearance);

  if (!result.success) {
    return false;
  }

  return updateAppearances(editor, nodeIds, () => result.data);
};

const updateLayers = (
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
    const appearance = getNodeAppearance(editor.getNode(nodeId));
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

// One history step for the whole selection. Nodes the update cannot apply to
// (missing slot, full list) are left unchanged.
const updateAppearances = (
  editor: Editor,
  nodeIds: string[],
  update: (appearance: Appearance) => Appearance | null
) => {
  const nextById = new Map<string, Appearance>();

  for (const nodeId of getAppearanceTargetNodeIds(editor, nodeIds)) {
    const appearance = getNodeAppearance(editor.getNode(nodeId));
    const next = update(appearance);

    if (next && next !== appearance) {
      nextById.set(nodeId, next);
    }
  }

  return applyAppearances(editor, nextById);
};

const applyAppearances = (
  editor: Editor,
  nextById: Map<string, Appearance>
) => {
  if (nextById.size === 0) {
    return false;
  }

  editor.updateNodes([...nextById.keys()], (node: NodeDocument) => {
    return { appearance: nextById.get(node.id) };
  });

  return true;
};

// The box the node's layers actually paint through.
const getRenderedPaintBox = (editor: Editor, nodeId: string) => {
  return (
    getRenderedAppearanceObject(editor, nodeId)?.paintBox ??
    editor.getNodeRenderGeometry(nodeId)?.paintBox ??
    null
  );
};
