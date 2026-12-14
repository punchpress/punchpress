import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { NodeRenderGeometry } from "../nodes";
import type { AppearanceList } from "./appearance-commands";
import {
  buildAppearanceElements,
  type SvgElement,
} from "./appearance-elements";
import { createSolidAppearance } from "./appearance-layers";
import {
  buildAppearanceObjects,
  getPrimaryPaint,
} from "./appearance-render-plan";
import type { AppearanceObject, Paint } from "./appearance-types";
import { canExtrude } from "./effects/effect-commands";
import {
  buildEffectFilter,
  type EffectPresentation,
} from "./effects/effect-filter";
import type { Effect } from "./effects/effect-model";
import { getLeafEffectPresentation } from "./effects/effect-owner";
import {
  appendEffectRecipe,
  EFFECT_RECIPES,
  type EffectRecipe,
} from "./effects/effect-recipes";
import { getNodeAppearance } from "./node-appearance";
import { insertGradientStop, removeGradientStop } from "./paint";

type PaintGeometry = NonNullable<Parameters<typeof buildAppearanceObjects>[1]>;
type LinearGradientPaint = Extract<Paint, { kind: "linear-gradient" }>;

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

export interface EffectSamplePresentation {
  effects: EffectPresentation | null;
  objects: readonly AppearanceObject[];
  viewBox: string;
}

export interface EditorAppearancePresentationSlice {
  addGradientStop(
    list: AppearanceList,
    layerId: string,
    offset?: number
  ): boolean;
  applyEffectRecipe(
    recipe: EffectRecipe,
    height: number,
    nodeIds?: string[]
  ): boolean;
  buildAppearanceElements(
    objects: readonly AppearanceObject[],
    allocateId: (key: string) => string,
    options?: { hidden?: boolean }
  ): SvgElement[];
  buildAppearanceObjects(
    node: { id: string; opacity?: number } | null | undefined,
    geometry: PaintGeometry | null | undefined
  ): readonly AppearanceObject[];
  buildEffectFilter(
    presentation: EffectPresentation,
    id: string,
    options?: { shadowsOnly?: boolean }
  ): SvgElement;
  canExtrude(nodeIds?: string[]): boolean;
  getEffectRecipes(): readonly EffectRecipe[];
  getEffectSamplePresentation(input: {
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
  getLeafEffectPresentation(
    node: NodeDocument | null | undefined,
    geometry: NodeRenderGeometry | null | undefined
  ): EffectPresentation | null;
  getNodePrimaryPaint(node: unknown): {
    fill: string | null;
    stroke: string | null;
    strokeWidth: number;
  };
  previewEffectRecipe(
    effects: readonly Effect[],
    recipe: EffectRecipe,
    height: number
  ): Effect[];
  removeGradientStop(
    list: AppearanceList,
    layerId: string,
    stopId: string
  ): boolean;
}

const isLinearGradientPaint = (
  paint: Paint | undefined
): paint is LinearGradientPaint => paint?.kind === "linear-gradient";

export const editorAppearancePresentationSlice: EditorAppearancePresentationSlice &
  ThisType<Editor> = {
  buildAppearanceElements(objects, allocateId, options) {
    return buildAppearanceElements(objects, allocateId, options);
  },

  buildAppearanceObjects(node, geometry) {
    return buildAppearanceObjects(node, geometry, (id) =>
      this.getPaintNode(id)
    );
  },

  buildEffectFilter(presentation, id, options) {
    return buildEffectFilter(presentation, id, options);
  },

  canExtrude(nodeIds) {
    return canExtrude(this, nodeIds ?? this.selectedNodeIds);
  },

  getEffectRecipes() {
    return EFFECT_RECIPES;
  },

  previewEffectRecipe(effects, recipe, height) {
    return appendEffectRecipe(effects, recipe, height);
  },

  applyEffectRecipe(recipe, height, nodeIds) {
    const resolvedIds = nodeIds ?? this.selectedNodeIds;
    const current = this.getSelectionEffects(resolvedIds);
    if (current.isMixed) {
      return false;
    }

    return this.setEffects(
      appendEffectRecipe(current.effects, recipe, height),
      resolvedIds
    );
  },

  getEffectSamplePresentation({ effects, geometry, idPrefix, node, recipe }) {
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

  getLeafEffectPresentation(node, geometry) {
    return getLeafEffectPresentation(node, geometry);
  },

  getNodePrimaryPaint(node) {
    return getPrimaryPaint(getNodeAppearance(node));
  },

  addGradientStop(list, layerId, offset) {
    const resolved = this.getAppearanceLayer(list, layerId);
    const current = resolved?.layer.paint;

    if (!resolved || !isLinearGradientPaint(current)) {
      return false;
    }

    const next = insertGradientStop(
      current,
      offset ?? getWidestGradientGapMiddle(current)
    );
    return next
      ? this.updateAppearanceLayer(resolved.slot, { paint: next })
      : false;
  },

  removeGradientStop(list, layerId, stopId) {
    const resolved = this.getAppearanceLayer(list, layerId);
    const current = resolved?.layer.paint;

    if (!resolved || !isLinearGradientPaint(current)) {
      return false;
    }

    const next = removeGradientStop(current, stopId);
    return next
      ? this.updateAppearanceLayer(resolved.slot, { paint: next })
      : false;
  },
};
