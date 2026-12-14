import type { Editor } from "../../editor";
import { isCommittedPlacement } from "./preview-shell-placement";
import type { RenderItem, RenderLayer, RenderTree } from "./render-tree";
import type { getRenderTreeIndex } from "./render-tree-index";

type LayerCoverage = "covered" | "empty" | "partial";

export const addContentAncestorLayers = (
  editor: Editor,
  nodeId: string,
  index: ReturnType<typeof getRenderTreeIndex>,
  carriedLayerIds: ReadonlySet<string>,
  affectedLayerIds: Set<string>
) => {
  let node = editor.nodes.get(nodeId);

  while (node) {
    if (
      !carriedLayerIds.has(node.id) &&
      index.parentLayerIds.has(`layer:${node.id}`)
    ) {
      if (affectedLayerIds.has(node.id)) {
        return;
      }

      affectedLayerIds.add(node.id);
    }

    node = node.parentId ? editor.nodes.get(node.parentId) : null;
  }
};

export const getCoveredLayerRoots = (
  editor: Editor,
  tree: RenderTree,
  previewNodeIds: readonly string[],
  committedNodeIdSet: ReadonlySet<string>
) => {
  const requestedNodeIdSet = new Set(previewNodeIds);
  const getCoverage = createLayerCoverage(editor, committedNodeIdSet);
  const roots: RenderLayer[] = [];

  const visit = (items: RenderItem[], isUnderRequested: boolean) => {
    for (const item of items) {
      if (item.kind === "composite") {
        visit(item.children, isUnderRequested);
        continue;
      }

      if (item.kind !== "layer") {
        continue;
      }

      const isRequested = requestedNodeIdSet.has(item.nodeId);
      const isCandidate =
        editor.nodes.get(item.nodeId)?.type === "artboard"
          ? isRequested
          : isRequested || isUnderRequested;

      if (isCandidate && getCoverage(item) === "covered") {
        roots.push(item);
        continue;
      }

      visit(item.children, isUnderRequested || isRequested);
    }
  };

  visit(tree.items, false);

  return roots;
};

export const collectCarried = (
  layer: RenderLayer,
  carriedLayerIds: Set<string>,
  movedPlacedNodeIds: Set<string>
) => {
  carriedLayerIds.add(layer.nodeId);

  collectCarriedItems(layer.children, carriedLayerIds, movedPlacedNodeIds);
};

const createLayerCoverage = (
  editor: Editor,
  committedNodeIdSet: ReadonlySet<string>
) => {
  const coverageByLayer = new Map<RenderLayer, LayerCoverage>();
  const pathEditingNodeId = editor.tools.pathEditing.nodeId ?? null;

  const getCoverage = (layer: RenderLayer): LayerCoverage => {
    const cached = coverageByLayer.get(layer);

    if (cached) {
      return cached;
    }

    let coverage: LayerCoverage = "empty";

    if (
      pathEditingNodeId &&
      editor.nodes.isDescendantOf(pathEditingNodeId, layer.nodeId)
    ) {
      coverage = "partial";
    } else {
      for (const child of layer.children) {
        const childCoverage = getChildCoverage(child);

        if (childCoverage === "partial") {
          coverage = "partial";
          break;
        }

        if (childCoverage === "covered") {
          coverage = "covered";
        }
      }
    }

    coverageByLayer.set(layer, coverage);

    return coverage;
  };

  const getChildCoverage = (child: RenderItem): LayerCoverage => {
    if (child.kind === "layer") {
      return getCoverage(child);
    }

    if (child.kind === "composite") {
      return combineCoverage(child.children.map(getChildCoverage));
    }

    return isCommittedPlacement(editor, child.nodeId, committedNodeIdSet)
      ? "covered"
      : "partial";
  };

  return getCoverage;
};

const collectCarriedItems = (
  items: RenderItem[],
  carriedLayerIds: Set<string>,
  movedPlacedNodeIds: Set<string>
) => {
  for (const child of items) {
    if (child.kind === "layer") {
      collectCarried(child, carriedLayerIds, movedPlacedNodeIds);
    } else if (child.kind === "composite") {
      collectCarriedItems(child.children, carriedLayerIds, movedPlacedNodeIds);
    } else {
      movedPlacedNodeIds.add(child.nodeId);
    }
  }
};

const combineCoverage = (coverages: LayerCoverage[]): LayerCoverage => {
  if (coverages.includes("partial")) {
    return "partial";
  }

  return coverages.includes("covered") ? "covered" : "empty";
};
