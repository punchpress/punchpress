import type { Editor } from "../../editor";
import { getEffectTargetNodeIds } from "./effect-commands";
import { type Effect, getNodeEffects } from "./effect-model";

export interface SelectionEffects {
  effects: readonly Effect[];
  isMixed: boolean;
  targetCount: number;
}

interface CachedSelectionEffects {
  nodeIdList: readonly string[];
  nodeIdsKey: string;
  nodes: unknown;
  result: SelectionEffects;
}

const cacheByEditor = new WeakMap<object, CachedSelectionEffects>();

export const getSelectionEffects = (
  editor: Editor,
  nodeIds: string[]
): SelectionEffects => {
  const nodes = editor.getState().nodes;
  const cached = cacheByEditor.get(editor);

  if (cached && cached.nodes === nodes && cached.nodeIdList === nodeIds) {
    return cached.result;
  }

  const nodeIdsKey = nodeIds.join("\0");

  if (cached && cached.nodes === nodes && cached.nodeIdsKey === nodeIdsKey) {
    cacheByEditor.set(editor, { ...cached, nodeIdList: nodeIds });
    return cached.result;
  }

  const result = buildSelectionEffects(editor, nodeIds);

  cacheByEditor.set(editor, {
    nodeIdList: nodeIds,
    nodeIdsKey,
    nodes,
    result,
  });

  return result;
};

export const getEffectIds = (editor: Editor, nodeIds: string[]): string[] => {
  const { effects, isMixed } = getSelectionEffects(editor, nodeIds);

  return isMixed ? [] : effects.map((effect) => effect.id);
};

export const getEffect = (
  editor: Editor,
  effectId: string,
  nodeIds: string[]
): { effect: Effect; index: number } | null => {
  const { effects, isMixed } = getSelectionEffects(editor, nodeIds);
  const index = isMixed
    ? -1
    : effects.findIndex((effect) => effect.id === effectId);

  return index < 0 ? null : { effect: effects[index], index };
};

const buildSelectionEffects = (
  editor: Editor,
  nodeIds: string[]
): SelectionEffects => {
  const stacks = getEffectTargetNodeIds(editor, nodeIds).map((nodeId) => {
    return getNodeEffects(editor.nodes.get(nodeId));
  });
  const [first = []] = stacks;

  return {
    effects: first,
    isMixed: stacks.some((stack) => !areEffectStacksEqual(stack, first)),
    targetCount: stacks.length,
  };
};

const areEffectStacksEqual = (a: readonly Effect[], b: readonly Effect[]) => {
  return (
    a.length === b.length &&
    a.every((effect, index) => {
      const other = b[index];

      return (
        effect.kind === other.kind &&
        effect.enabled === other.enabled &&
        effect.color === other.color &&
        effect.opacity === other.opacity &&
        effect.x === other.x &&
        effect.y === other.y &&
        (effect.kind !== "drop-shadow" ||
          (other.kind === "drop-shadow" && effect.blur === other.blur))
      );
    })
  );
};
