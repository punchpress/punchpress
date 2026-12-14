import type { Editor } from "../editor";
import {
  type AppearanceList,
  type AppearanceSlot,
  addFill as addEditorFill,
  addStroke as addEditorStroke,
  getAppearanceGradientAngle as getEditorAppearanceGradientAngle,
  moveAppearanceLayer as moveEditorAppearanceLayer,
  removeAppearanceLayer as removeEditorAppearanceLayer,
  setAppearance as setEditorAppearance,
  setGradientAngle as setEditorGradientAngle,
  setPaintKind as setEditorPaintKind,
  updateAppearanceLayer as updateEditorAppearanceLayer,
} from "./appearance-commands";
import {
  buildAppearanceElements,
  type SvgElement,
} from "./appearance-elements";
import {
  canAlignStrokes as canEditorAlignStrokes,
  getAppearanceLayer as getEditorAppearanceLayer,
  getAppearanceLayerIds as getEditorAppearanceLayerIds,
  getPrimaryStrokeStyle as getEditorPrimaryStrokeStyle,
  getSelectionAppearance as getEditorSelectionAppearance,
  type PrimaryStrokeStyle,
  type SelectionAppearance,
} from "./appearance-inspection";
import type { LayerPatch } from "./appearance-layer-patch";
import {
  buildAppearanceObjects,
  getPrimaryPaint,
} from "./appearance-render-plan";
import type {
  Appearance,
  AppearanceObject,
  FillLayer,
  Paint,
  StrokeLayer,
} from "./appearance-types";
import {
  createEditorAppearanceEffectsApi,
  type EditorAppearanceEffectsApi,
} from "./editor-appearance-effects-api";
import {
  createEditorAppearanceMasksApi,
  type EditorAppearanceMasksApi,
} from "./editor-appearance-masks-api";
import { getNodeAppearance } from "./node-appearance";
import { insertGradientStop, removeGradientStop } from "./paint";

type PaintGeometry = NonNullable<Parameters<typeof buildAppearanceObjects>[1]>;
type LinearGradientPaint = Extract<Paint, { kind: "linear-gradient" }>;

const getWidestGradientGapMiddle = (paint: LinearGradientPaint) => {
  let best = { middle: 0.5, size: -1 };

  for (let index = 1; index < paint.stops.length; index += 1) {
    const from = paint.stops[index - 1].offset;
    const to = paint.stops[index].offset;

    if (to - from > best.size) {
      best = { middle: (from + to) / 2, size: to - from };
    }
  }

  return best.middle;
};

const isLinearGradientPaint = (
  paint: Paint | undefined
): paint is LinearGradientPaint => paint?.kind === "linear-gradient";

export interface EditorAppearanceApi {
  addFill(nodeIds?: string[]): boolean;
  addGradientStop(
    list: AppearanceList,
    layerId: string,
    offset?: number
  ): boolean;
  addStroke(nodeIds?: string[]): boolean;
  buildElements(
    objects: readonly AppearanceObject[],
    allocateId: (key: string) => string,
    options?: { hidden?: boolean }
  ): SvgElement[];
  buildObjects(
    node: { id: string; opacity?: number } | null | undefined,
    geometry: PaintGeometry | null | undefined
  ): readonly AppearanceObject[];
  canAlignStrokes(nodeIds?: string[]): boolean;
  readonly effects: EditorAppearanceEffectsApi;
  getGradientAngle(slot: AppearanceSlot, nodeIds?: string[]): number | null;
  getLayer(
    list: AppearanceList,
    layerId: string,
    nodeIds?: string[]
  ): { layer: FillLayer | StrokeLayer; slot: AppearanceSlot } | null;
  getLayerIds(list: AppearanceList, nodeIds?: string[]): string[];
  getNodePrimaryPaint(node: unknown): {
    fill: string | null;
    stroke: string | null;
    strokeWidth: number;
  };
  getPrimaryStrokeStyle(nodeIds?: string[]): PrimaryStrokeStyle | null;
  getSelection(nodeIds?: string[]): SelectionAppearance | null;
  readonly masks: EditorAppearanceMasksApi;
  moveLayer(slot: AppearanceSlot, toIndex: number, nodeIds?: string[]): boolean;
  removeGradientStop(
    list: AppearanceList,
    layerId: string,
    stopId: string
  ): boolean;
  removeLayer(slot: AppearanceSlot, nodeIds?: string[]): boolean;
  set(appearance: Appearance, nodeIds?: string[]): boolean;
  setGradientAngle(
    slot: AppearanceSlot,
    angle: number,
    nodeIds?: string[]
  ): boolean;
  setPaintKind(
    slot: AppearanceSlot,
    kind: "solid" | "linear-gradient",
    nodeIds?: string[]
  ): boolean;
  updateLayer(
    slot: AppearanceSlot,
    patch: LayerPatch,
    nodeIds?: string[]
  ): boolean;
}

export const createEditorAppearanceApi = (
  editor: Editor
): EditorAppearanceApi => {
  const effects = createEditorAppearanceEffectsApi(editor);
  const masks = createEditorAppearanceMasksApi(editor);

  const api: EditorAppearanceApi = {
    effects,
    masks,

    addFill(nodeIds) {
      return addEditorFill(editor, nodeIds ?? editor.selectedNodeIds);
    },

    addStroke(nodeIds) {
      return addEditorStroke(editor, nodeIds ?? editor.selectedNodeIds);
    },

    updateLayer(slot, patch, nodeIds) {
      return updateEditorAppearanceLayer(
        editor,
        slot,
        patch,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    removeLayer(slot, nodeIds) {
      return removeEditorAppearanceLayer(
        editor,
        slot,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    moveLayer(slot, toIndex, nodeIds) {
      return moveEditorAppearanceLayer(
        editor,
        slot,
        toIndex,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getPrimaryStrokeStyle(nodeIds) {
      return getEditorPrimaryStrokeStyle(
        editor,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    setPaintKind(slot, kind, nodeIds) {
      return setEditorPaintKind(
        editor,
        slot,
        kind,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    setGradientAngle(slot, angle, nodeIds) {
      return setEditorGradientAngle(
        editor,
        slot,
        angle,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getGradientAngle(slot, nodeIds) {
      return getEditorAppearanceGradientAngle(
        editor,
        slot,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    canAlignStrokes(nodeIds) {
      return canEditorAlignStrokes(editor, nodeIds ?? editor.selectedNodeIds);
    },

    getSelection(nodeIds) {
      return getEditorSelectionAppearance(
        editor,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getLayerIds(list, nodeIds) {
      return getEditorAppearanceLayerIds(
        editor,
        list,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getLayer(list, layerId, nodeIds) {
      return getEditorAppearanceLayer(
        editor,
        list,
        layerId,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    set(appearance, nodeIds) {
      return setEditorAppearance(
        editor,
        appearance,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    buildElements(objects, allocateId, options) {
      return buildAppearanceElements(objects, allocateId, options);
    },

    buildObjects(node, geometry) {
      return buildAppearanceObjects(node, geometry, (id) =>
        editor.getPaintNode(id)
      );
    },

    getNodePrimaryPaint(node) {
      return getPrimaryPaint(getNodeAppearance(node));
    },

    addGradientStop(list, layerId, offset) {
      const resolved = api.getLayer(list, layerId);
      const current = resolved?.layer.paint;

      if (!resolved || !isLinearGradientPaint(current)) {
        return false;
      }

      const next = insertGradientStop(
        current,
        offset ?? getWidestGradientGapMiddle(current)
      );
      return next ? api.updateLayer(resolved.slot, { paint: next }) : false;
    },

    removeGradientStop(list, layerId, stopId) {
      const resolved = api.getLayer(list, layerId);
      const current = resolved?.layer.paint;

      if (!resolved || !isLinearGradientPaint(current)) {
        return false;
      }

      const next = removeGradientStop(current, stopId);
      return next ? api.updateLayer(resolved.slot, { paint: next }) : false;
    },
  };

  return api;
};
