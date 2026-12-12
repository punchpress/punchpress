import type { NodeDocument } from "@punchpress/punch-schema";
import type { NodeRenderGeometry } from "../../nodes/node-capabilities-types";
import {
  type EffectPresentation,
  getEffectPresentation,
} from "./effect-filter";
import { getLeafEffectInk } from "./effect-ink";
import { getNodeEffects } from "./effect-model";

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
