import type { NodeDocument } from "@punchpress/punch-schema";
import type { NodeRenderGeometry } from "../../nodes/node-capabilities-types";
import {
  type EffectPresentation,
  getEffectPresentation,
} from "./effect-filter";
import { getLeafEffectInk } from "./effect-ink";
import { getNodeEffects } from "./effect-model";

// The one place renderers learn how a leaf owner composites its effects:
// canvas shells, dense surfaces, the text-edit preview, and export all ask
// here, so they cannot disagree. `geometry` is whatever geometry the renderer
// paints (live preview geometry while editing).
export const getLeafEffectPresentation = (
  node: NodeDocument | null | undefined,
  geometry: NodeRenderGeometry | null | undefined
): EffectPresentation | null => {
  const effects = getNodeEffects(node);

  if (effects.length === 0) {
    return null;
  }

  return getEffectPresentation(effects, getLeafEffectInk(node, geometry));
};
