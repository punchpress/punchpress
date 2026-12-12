import type { Editor } from "../editor";
import { getSelectionProperty } from "../selection/inspection/selection-inspection";
import {
  type AppearanceList,
  type AppearanceSlot,
  getAppearanceTargetNodeIds,
} from "./appearance-commands";
import { canAlignPaths } from "./appearance-render-plan";
import type { Appearance, FillLayer, StrokeLayer } from "./appearance-types";
import { getNodeAppearance } from "./node-appearance";
import { getRenderedAppearancePaths } from "./rendered-appearance";

export interface PrimaryStrokeStyle {
  cap: StrokeLayer["cap"] | null;
  isCapMixed: boolean;
  isJoinMixed: boolean;
  join: StrokeLayer["join"] | null;
}

export interface SelectionAppearance {
  appearance: Appearance | null;
  isMixed: boolean;
}

export const getSelectionAppearance = (
  editor: Editor,
  nodeIds: string[]
): SelectionAppearance | null => {
  const property = getSelectionProperty(editor, "appearance", nodeIds);

  if (!property) {
    return null;
  }

  if (!property.isMixed) {
    return { appearance: property.value as Appearance, isMixed: false };
  }

  const [firstNodeId] = getAppearanceTargetNodeIds(editor, nodeIds);

  return {
    appearance: firstNodeId
      ? getNodeAppearance(editor.getNode(firstNodeId))
      : null,
    isMixed: true,
  };
};

export const getAppearanceLayerIds = (
  editor: Editor,
  list: AppearanceList,
  nodeIds: string[]
): string[] => {
  const layers = getSharedLayers(editor, list, nodeIds);

  return layers ? layers.map((layer) => layer.id) : [];
};

export const getAppearanceLayer = (
  editor: Editor,
  list: AppearanceList,
  layerId: string,
  nodeIds: string[]
): { layer: FillLayer | StrokeLayer; slot: AppearanceSlot } | null => {
  const layers = getSharedLayers(editor, list, nodeIds);
  const index = layers ? layers.findIndex((layer) => layer.id === layerId) : -1;

  return layers && index >= 0
    ? { layer: layers[index], slot: { index, list } }
    : null;
};

export const getPrimaryStrokeStyle = (
  editor: Editor,
  nodeIds: string[]
): PrimaryStrokeStyle | null => {
  const strokes = getAppearanceTargetNodeIds(editor, nodeIds).map((nodeId) => {
    return getNodeAppearance(editor.getNode(nodeId)).strokes[0] ?? null;
  });

  if (strokes.length === 0 || strokes.some((stroke) => !stroke)) {
    return null;
  }

  const [first] = strokes as StrokeLayer[];
  const isCapMixed = strokes.some((stroke) => stroke?.cap !== first.cap);
  const isJoinMixed = strokes.some((stroke) => stroke?.join !== first.join);

  return {
    cap: isCapMixed ? null : first.cap,
    isCapMixed,
    isJoinMixed,
    join: isJoinMixed ? null : first.join,
  };
};

export const canAlignStrokes = (editor: Editor, nodeIds: string[]) => {
  return getAppearanceTargetNodeIds(editor, nodeIds).every((nodeId) => {
    const paths = getRenderedAppearancePaths(editor, nodeId);

    return !paths || canAlignPaths(paths);
  });
};

const getSharedLayers = (
  editor: Editor,
  list: AppearanceList,
  nodeIds: string[]
): readonly (FillLayer | StrokeLayer)[] | null => {
  const selection = getSelectionAppearance(editor, nodeIds);

  return selection?.appearance && !selection.isMixed
    ? selection.appearance[list]
    : null;
};
