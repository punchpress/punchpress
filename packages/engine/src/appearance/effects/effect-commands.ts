import {
  effectsSchema,
  MAX_EFFECTS,
  type NodeDocument,
  parseColor,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { clamp } from "../../nodes/primitives/math";
import {
  canOwnEffects,
  createDropShadow,
  createEffectId,
  type DropShadow,
  type Effect,
  getNodeEffects,
} from "./effect-model";

type EffectPatch = Partial<
  Pick<DropShadow, "blur" | "enabled" | "opacity" | "x" | "y">
> & {
  color?: string;
};

const MAX_BLUR = 1000;
const MAX_OFFSET = 10_000;

export const getEffectTargetNodeIds = (editor: Editor, nodeIds: string[]) => {
  const targets = nodeIds.flatMap((nodeId) => {
    const node = editor.getNode(nodeId);
    const parent = node ? editor.getNode(node.parentId) : null;

    if (node?.type === "path" && parent?.type === "vector") {
      return [parent.id];
    }

    return canOwnEffects(node, parent) ? [nodeId] : [];
  });

  return [...new Set(targets)];
};

export const canExtrude = (
  editor: Editor,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  const ids = getEffectTargetNodeIds(editor, nodeIds);
  return (
    ids.length > 0 &&
    ids.every((id) => {
      const node = editor.getNode(id);
      return Boolean(
        node &&
        (node.type === "text" || node.type === "shape" || node.type === "path")
      );
    })
  );
};

export const addEffect = (
  editor: Editor,
  kind: Effect["kind"] = "drop-shadow",
  nodeIds: string[] = editor.selectedNodeIds
) => {
  if (kind === "extrude" && !canExtrude(editor, nodeIds)) return false;
  return updateEffects(editor, nodeIds, (effects) => {
    if (effects.length >= MAX_EFFECTS) {
      return null;
    }

    const shadow = createDropShadow(createEffectId(effects, kind));
    if (kind === "extrude") {
      const { blur: _blur, ...base } = shadow;
      return [...effects, { ...base, kind }];
    }
    return [...effects, shadow];
  });
};

export const updateEffect = (
  editor: Editor,
  index: number,
  patch: EffectPatch,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateEffects(editor, nodeIds, (effects) => {
    const effect = effects[index];
    const next = effect ? applyEffectPatch(effect, patch) : null;

    return next
      ? effects.map((current, at) => (at === index ? next : current))
      : null;
  });
};

export const removeEffect = (
  editor: Editor,
  index: number,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateEffects(editor, nodeIds, (effects) => {
    return effects[index]
      ? effects.filter((_effect, at) => at !== index)
      : null;
  });
};

export const moveEffect = (
  editor: Editor,
  index: number,
  toIndex: number,
  nodeIds: string[] = editor.selectedNodeIds
) => {
  return updateEffects(editor, nodeIds, (effects) => {
    if (!(effects[index] && effects[toIndex]) || index === toIndex) {
      return null;
    }

    const next = [...effects];
    const [effect] = next.splice(index, 1);

    next.splice(toIndex, 0, effect);

    return next;
  });
};

export const setEffects = (
  editor: Editor,
  effects: readonly Effect[],
  nodeIds: string[] = editor.selectedNodeIds
) => {
  const result = effectsSchema.safeParse(effects);

  if (
    !result.success ||
    (result.data.some((effect) => effect.kind === "extrude") &&
      !canExtrude(editor, nodeIds))
  ) {
    return false;
  }

  return updateEffects(editor, nodeIds, () => result.data);
};

const updateEffects = (
  editor: Editor,
  nodeIds: string[],
  update: (effects: readonly Effect[]) => readonly Effect[] | null
) => {
  const nextById = new Map<string, readonly Effect[]>();

  for (const nodeId of getEffectTargetNodeIds(editor, nodeIds)) {
    const effects = getNodeEffects(editor.getNode(nodeId));
    const next = update(effects);

    if (next && next !== effects) {
      nextById.set(nodeId, next);
    }
  }

  if (nextById.size === 0) {
    return false;
  }

  editor.updateNodes([...nextById.keys()], (node: NodeDocument) => {
    return { effects: nextById.get(node.id) };
  });

  return true;
};

const applyEffectPatch = (effect: Effect, patch: EffectPatch) => {
  const next = { ...effect };

  if (patch.color !== undefined) {
    const parsed = parseColor(patch.color);

    if (!parsed) {
      return null;
    }

    next.color = parsed.color;
  }

  if (typeof patch.enabled === "boolean") {
    next.enabled = patch.enabled;
  }

  if (Number.isFinite(patch.opacity)) {
    next.opacity = clamp(patch.opacity as number, 0, 1);
  }

  if (next.kind === "drop-shadow" && Number.isFinite(patch.blur)) {
    next.blur = clamp(patch.blur as number, 0, MAX_BLUR);
  }

  if (Number.isFinite(patch.x)) {
    next.x = clamp(patch.x as number, -MAX_OFFSET, MAX_OFFSET);
  }

  if (Number.isFinite(patch.y)) {
    next.y = clamp(patch.y as number, -MAX_OFFSET, MAX_OFFSET);
  }

  return next;
};
