import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { NodeRenderGeometry } from "../nodes";
import type { SvgElement } from "./appearance-elements";
import { createSolidAppearance } from "./appearance-layers";
import { buildAppearanceObjects } from "./appearance-render-plan";
import type { AppearanceObject } from "./appearance-types";
import {
  addEffect as addEditorEffect,
  canExtrude as canEditorExtrude,
  moveEffect as moveEditorEffect,
  removeEffect as removeEditorEffect,
  setEffects as setEditorEffects,
  updateEffect as updateEditorEffect,
} from "./effects/effect-commands";
import {
  buildEffectFilter,
  type EffectPresentation,
} from "./effects/effect-filter";
import {
  getEffect as getEditorEffect,
  getEffectIds as getEditorEffectIds,
  getSelectionEffects as getEditorSelectionEffects,
  type SelectionEffects,
} from "./effects/effect-inspection";
import type { DropShadow, Effect } from "./effects/effect-model";
import { getLeafEffectPresentation } from "./effects/effect-owner";
import {
  appendEffectRecipe,
  EFFECT_RECIPES,
  type EffectRecipe,
} from "./effects/effect-recipes";

type PaintGeometry = NonNullable<Parameters<typeof buildAppearanceObjects>[1]>;

type EffectPatch = Partial<
  Pick<DropShadow, "blur" | "enabled" | "opacity" | "x" | "y">
> & {
  color?: string;
};

const EFFECT_SAMPLE_ART = {
  bbox: { height: 100, maxX: 100, maxY: 100, minX: 0, minY: 0, width: 100 },
  paths: [
    {
      d: "M38 0H66L100 100H75L69 80H31L24 100H0ZM50 19L37 60H63Z",
      fillRule: "evenodd" as const,
      key: "sample",
    },
  ],
};

const EFFECT_SAMPLE_APPEARANCE = createSolidAppearance({ fill: "#fff5da" });

export interface EffectSamplePresentation {
  effects: EffectPresentation | null;
  objects: readonly AppearanceObject[];
  viewBox: string;
}

export interface EditorAppearanceEffectsApi {
  add(kind?: Effect["kind"], nodeIds?: string[]): boolean;
  applyRecipe(
    recipe: EffectRecipe,
    height: number,
    nodeIds?: string[]
  ): boolean;
  buildFilter(
    presentation: EffectPresentation,
    id: string,
    options?: { shadowsOnly?: boolean }
  ): SvgElement;
  canExtrude(nodeIds?: string[]): boolean;
  get(
    effectId: string,
    nodeIds?: string[]
  ): { effect: Effect; index: number } | null;
  getIds(nodeIds?: string[]): string[];
  getLeafPresentation(
    node: NodeDocument | null | undefined,
    geometry: NodeRenderGeometry | null | undefined
  ): EffectPresentation | null;
  getRecipes(): readonly EffectRecipe[];
  getSamplePresentation(input: {
    effects: Effect[];
    geometry:
      | (PaintGeometry & {
          bbox: typeof EFFECT_SAMPLE_ART.bbox;
        })
      | null;
    idPrefix: string;
    node: { type: string };
    recipe: EffectRecipe;
  }): EffectSamplePresentation;
  getSelection(nodeIds?: string[]): SelectionEffects;
  move(index: number, toIndex: number, nodeIds?: string[]): boolean;
  previewRecipe(
    effects: readonly Effect[],
    recipe: EffectRecipe,
    height: number
  ): Effect[];
  remove(index: number, nodeIds?: string[]): boolean;
  set(effects: readonly Effect[], nodeIds?: string[]): boolean;
  update(index: number, patch: EffectPatch, nodeIds?: string[]): boolean;
}

export const createEditorAppearanceEffectsApi = (
  editor: Editor
): EditorAppearanceEffectsApi => {
  const api: EditorAppearanceEffectsApi = {
    add(kind = "drop-shadow", nodeIds) {
      return addEditorEffect(editor, kind, nodeIds ?? editor.selectedNodeIds);
    },

    update(index, patch, nodeIds) {
      return updateEditorEffect(
        editor,
        index,
        patch,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    remove(index, nodeIds) {
      return removeEditorEffect(
        editor,
        index,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    move(index, toIndex, nodeIds) {
      return moveEditorEffect(
        editor,
        index,
        toIndex,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    set(effects, nodeIds) {
      return setEditorEffects(
        editor,
        effects,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getSelection(nodeIds) {
      return getEditorSelectionEffects(
        editor,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    getIds(nodeIds) {
      return getEditorEffectIds(editor, nodeIds ?? editor.selectedNodeIds);
    },

    get(effectId, nodeIds) {
      return getEditorEffect(
        editor,
        effectId,
        nodeIds ?? editor.selectedNodeIds
      );
    },

    buildFilter(presentation, id, options) {
      return buildEffectFilter(presentation, id, options);
    },

    canExtrude(nodeIds) {
      return canEditorExtrude(editor, nodeIds ?? editor.selectedNodeIds);
    },

    getRecipes() {
      return EFFECT_RECIPES;
    },

    previewRecipe(effects, recipe, height) {
      return appendEffectRecipe(effects, recipe, height);
    },

    applyRecipe(recipe, height, nodeIds) {
      const resolvedIds = nodeIds ?? editor.selectedNodeIds;
      const current = api.getSelection(resolvedIds);
      if (current.isMixed) {
        return false;
      }

      return api.set(
        appendEffectRecipe(current.effects, recipe, height),
        resolvedIds
      );
    },

    getSamplePresentation({ effects, geometry, idPrefix, node, recipe }) {
      const useSample =
        !(geometry?.bbox?.height && geometry?.paths?.length) ||
        node.type === "vector" ||
        node.type === "group" ||
        geometry.paths.length > 80;
      const art = useSample ? EFFECT_SAMPLE_ART : geometry;
      const box = art.bbox;
      const face = {
        appearance: EFFECT_SAMPLE_APPEARANCE,
        effects: useSample ? appendEffectRecipe([], recipe, 100) : effects,
        id: idPrefix,
        type: "shape" as const,
      };
      const pad = box.height * 0.32;
      const viewBox = [
        box.minX - pad,
        box.minY - pad,
        box.width + 2 * pad,
        box.height + 2 * pad,
      ].join(" ");

      return {
        effects: getLeafEffectPresentation(
          face as unknown as NodeDocument,
          art as unknown as NodeRenderGeometry
        ),
        objects: buildAppearanceObjects(face, art, () => null),
        viewBox,
      };
    },

    getLeafPresentation(node, geometry) {
      return getLeafEffectPresentation(node, geometry);
    },
  };

  return api;
};
