import type { Editor } from "../../editor";
import {
  addContentAncestorLayers,
  collectCarried,
  getCoveredLayerRoots,
} from "./preview-layer-coverage";
import { resolvePlacedPreviewNodeIds } from "./preview-shell-placement";
import type { RenderTree } from "./render-tree";
import { getRenderTreeIndex } from "./render-tree-index";

export interface PreviewTarget {
  kind: "layer" | "shell" | "surface";
  nodeId: string;
}

export interface PreviewPresentationPlan {
  affectedLayerIds: ReadonlySet<string>;
  carriedLayerIds: ReadonlySet<string>;
  movedPlacedNodeIds: ReadonlySet<string>;
  targets: readonly PreviewTarget[];
}

interface PresentationPreview {
  delta?: unknown;
  effectiveNodeIdSet?: ReadonlySet<string>;
  nodeIds?: readonly string[];
  resize?: unknown;
  rotate?: unknown;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

const EMPTY_PLAN: PreviewPresentationPlan = {
  affectedLayerIds: EMPTY_SET,
  carriedLayerIds: EMPTY_SET,
  movedPlacedNodeIds: EMPTY_SET,
  targets: [],
};

interface CachedPlan {
  effectiveNodeIdSet: ReadonlySet<string> | undefined;
  isMove: boolean;
  nodes: unknown;
  pathEditingNodeId: string | null;
  plan: PreviewPresentationPlan;
  previewNodeIds: readonly string[];
  tree: RenderTree;
}

const cacheByEditor = new WeakMap<object, CachedPlan>();

export const getPreviewPresentationPlan = (
  editor: Editor,
  preview: PresentationPreview | null
): PreviewPresentationPlan => {
  const previewNodeIds = preview?.nodeIds || [];
  const tree: RenderTree = editor.nodes.getRenderTree();

  if (!(tree.placedNodeIds.length > 0 && previewNodeIds.length > 0)) {
    return EMPTY_PLAN;
  }

  const isMove = Boolean(preview?.delta && !preview.resize && !preview.rotate);
  const pathEditingNodeId = editor.tools.pathEditing.nodeId ?? null;
  const cached = cacheByEditor.get(editor);

  if (
    cached &&
    cached.tree === tree &&
    cached.nodes === editor.nodes.all &&
    haveSameIds(cached.previewNodeIds, previewNodeIds) &&
    haveSameIdSet(cached.effectiveNodeIdSet, preview?.effectiveNodeIdSet) &&
    cached.pathEditingNodeId === pathEditingNodeId &&
    cached.isMove === isMove
  ) {
    return cached.plan;
  }

  const plan = resolvePlan(editor, tree, {
    committedNodeIdSet: preview?.effectiveNodeIdSet || new Set(previewNodeIds),
    isMove,
    previewNodeIds,
  });

  cacheByEditor.set(editor, {
    effectiveNodeIdSet: preview?.effectiveNodeIdSet,
    isMove,
    nodes: editor.nodes.all,
    pathEditingNodeId,
    plan,
    previewNodeIds,
    tree,
  });

  return plan;
};

const haveSameIds = (left: readonly string[], right: readonly string[]) => {
  return (
    left === right ||
    (left.length === right.length &&
      left.every((nodeId, position) => nodeId === right[position]))
  );
};

const haveSameIdSet = (
  left: ReadonlySet<string> | undefined,
  right: ReadonlySet<string> | undefined
) => {
  if (left === right) {
    return true;
  }

  if (!(left && right) || left.size !== right.size) {
    return false;
  }

  for (const nodeId of left) {
    if (!right.has(nodeId)) {
      return false;
    }
  }

  return true;
};

interface PlanInputs {
  committedNodeIdSet: ReadonlySet<string>;
  isMove: boolean;
  previewNodeIds: readonly string[];
}

const resolvePlan = (
  editor: Editor,
  tree: RenderTree,
  { committedNodeIdSet, isMove, previewNodeIds }: PlanInputs
): PreviewPresentationPlan => {
  const index = getRenderTreeIndex(tree);
  const carriedLayerIds = new Set<string>();
  const movedPlacedNodeIds = new Set<string>();
  const targets: PreviewTarget[] = [];

  if (isMove) {
    for (const layer of getCoveredLayerRoots(
      editor,
      tree,
      previewNodeIds,
      committedNodeIdSet
    )) {
      targets.push({ kind: "layer", nodeId: layer.nodeId });
      collectCarried(layer, carriedLayerIds, movedPlacedNodeIds);
    }
  }

  const remainingNodeIds =
    movedPlacedNodeIds.size > 0
      ? tree.placedNodeIds.filter((nodeId) => !movedPlacedNodeIds.has(nodeId))
      : tree.placedNodeIds;

  for (const nodeId of resolvePlacedPreviewNodeIds(
    editor,
    remainingNodeIds,
    previewNodeIds,
    committedNodeIdSet
  )) {
    targets.push({ kind: index.placedKinds.get(nodeId) ?? "shell", nodeId });
    movedPlacedNodeIds.add(nodeId);
  }

  targets.sort((left, right) => {
    return (
      (index.order.get(getTargetKey(left)) ?? 0) -
      (index.order.get(getTargetKey(right)) ?? 0)
    );
  });

  const affectedLayerIds = new Set<string>();

  for (const target of targets) {
    let layerId = index.parentLayerIds.get(getTargetKey(target)) ?? null;

    while (layerId && !affectedLayerIds.has(layerId)) {
      affectedLayerIds.add(layerId);
      layerId = index.parentLayerIds.get(`layer:${layerId}`) ?? null;
    }
  }

  for (const nodeId of [...previewNodeIds, ...committedNodeIdSet]) {
    addContentAncestorLayers(
      editor,
      nodeId,
      index,
      carriedLayerIds,
      affectedLayerIds
    );
  }

  if (targets.length === 0 && affectedLayerIds.size === 0) {
    return EMPTY_PLAN;
  }

  return { affectedLayerIds, carriedLayerIds, movedPlacedNodeIds, targets };
};

const getTargetKey = (target: PreviewTarget) =>
  `${target.kind}:${target.nodeId}`;
