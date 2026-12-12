import {
  appearanceSchema,
  MAX_APPEARANCE_LAYERS,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  type AppearanceSlot,
  getAppearanceTargetNodeIds,
  getRenderedPaintBox,
  updateAppearances,
  updateLayers,
} from "./appearance-command-helpers";
import {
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
import type { Appearance, Paint } from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";
import { convertPaint, getGradientAngle, rotateGradientTo } from "./paint";

export {
  type AppearanceSlot,
  getAppearanceTargetNodeIds,
} from "./appearance-command-helpers";
export type { AppearanceList } from "./appearance-layer-patch";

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
