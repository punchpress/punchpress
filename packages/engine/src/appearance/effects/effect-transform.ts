import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { round } from "../../math";
import { type Effect, getNodeEffects } from "./effect-model";

export const scaleEffects = <T extends Effect>(
  effects: readonly T[],
  scale: number
): T[] => {
  const magnitude = Math.abs(scale);

  return effects.map((effect) => ({
    ...effect,
    ...(effect.kind === "drop-shadow" && {
      blur: round(effect.blur * magnitude, 2),
    }),
    x: round(effect.x * scale, 2),
    y: round(effect.y * scale, 2),
  }));
};

export const rotateEffects = <T extends Effect>(
  effects: readonly T[],
  degrees: number
): T[] => {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return effects.map((effect) => ({
    ...effect,
    x: round(effect.x * cos - effect.y * sin, 2),
    y: round(effect.x * sin + effect.y * cos, 2),
  }));
};

export const getScaledEffectsUpdate = (
  node: NodeDocument | null | undefined,
  scale: number
) => {
  const effects = getNodeEffects(node);

  return effects.length > 0 ? { effects: scaleEffects(effects, scale) } : {};
};

export const getBakedEffectContainers = (
  editor: Editor,
  requestedNodeIds: readonly string[],
  transformedNodeIds: readonly string[]
) => {
  const transformed = new Set(transformedNodeIds);
  const containers = new Map<string, readonly Effect[]>();

  const visit = (nodeId: string) => {
    const node = editor.nodes.get(nodeId);

    if (!(node && (node.type === "group" || node.type === "vector"))) {
      return;
    }

    if (!transformed.has(nodeId) && getNodeEffects(node).length > 0) {
      containers.set(nodeId, getNodeEffects(node));
    }

    for (const childId of editor.nodes.getChildIds(nodeId)) {
      visit(childId);
    }
  };

  for (const nodeId of requestedNodeIds) {
    visit(nodeId);
  }

  return containers;
};
