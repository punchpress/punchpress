import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getAncestorNodeIds, isArtboardNode } from "../../nodes";

const SPATIAL_SNAP_NODE_THRESHOLD = 64;
const SPATIAL_SNAP_VIEWPORT_PAD_RATIO = 0.5;
const SPATIAL_SNAP_MIN_PAD = 400;

export interface SnapBounds {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

export interface SnapLine {
  end: number;
  start: number;
  value: number;
}

export interface SnapTargets {
  sorted?: boolean;
  x: SnapLine[];
  y: SnapLine[];
}

const getCandidateNodes = (
  editor: Editor,
  movingAncestors: ReadonlySet<string>
): NodeDocument[] => {
  const allNodes = editor.nodes.all;
  const viewportBounds =
    allNodes.length > SPATIAL_SNAP_NODE_THRESHOLD
      ? editor.viewport.getWorldBounds()
      : null;

  if (!viewportBounds) {
    return allNodes;
  }

  const padX = Math.max(
    viewportBounds.width * SPATIAL_SNAP_VIEWPORT_PAD_RATIO,
    SPATIAL_SNAP_MIN_PAD
  );
  const padY = Math.max(
    viewportBounds.height * SPATIAL_SNAP_VIEWPORT_PAD_RATIO,
    SPATIAL_SNAP_MIN_PAD
  );
  const candidateIds = editor.nodes.getSpatialIndex().queryBounds({
    height: viewportBounds.height + padY * 2,
    maxX: viewportBounds.maxX + padX,
    maxY: viewportBounds.maxY + padY,
    minX: viewportBounds.minX - padX,
    minY: viewportBounds.minY - padY,
    width: viewportBounds.width + padX * 2,
  });

  for (const ancestorId of movingAncestors) {
    candidateIds.add(ancestorId);
  }

  const candidates: NodeDocument[] = [];
  for (const nodeId of candidateIds) {
    const node = editor.nodes.get(nodeId);
    if (node) {
      candidates.push(node);
    }
  }

  return candidates;
};

export const getSnapTargets = (editor: Editor, movingNodeIds: string[]) => {
  const excluded = new Set(movingNodeIds);
  const movingAncestors = new Set(
    movingNodeIds.flatMap((nodeId) =>
      getAncestorNodeIds(editor.nodes.all, nodeId)
    )
  );
  const spatialIndex = editor.nodes.getSpatialIndex();
  const targets: SnapTargets = { sorted: true, x: [], y: [] };

  for (const node of getCandidateNodes(editor, movingAncestors)) {
    if (
      excluded.has(node.id) ||
      (movingAncestors.has(node.id) && !isArtboardNode(node)) ||
      !isSnapCandidate(editor, node) ||
      !editor.nodes.isEffectivelyVisible(node.id)
    ) {
      continue;
    }

    const bounds =
      spatialIndex.getBounds(node.id) ?? getNodeSnapBounds(editor, node.id);

    if (bounds) {
      addBoundsLines(targets, bounds);
    }
  }

  targets.x.sort(compareSnapLines);
  targets.y.sort(compareSnapLines);

  return targets;
};

export const getNodeSnapBounds = (
  editor: Editor,
  nodeId: string
): SnapBounds | null => {
  return editor.nodes.getWorldBounds(nodeId);
};

export const getUnionSnapBounds = (editor: Editor, nodeIds: string[]) => {
  let union: SnapBounds | null = null;

  for (const nodeId of nodeIds) {
    const bounds = getNodeSnapBounds(editor, nodeId);

    if (!bounds) {
      continue;
    }

    union = union
      ? {
          maxX: Math.max(union.maxX, bounds.maxX),
          maxY: Math.max(union.maxY, bounds.maxY),
          minX: Math.min(union.minX, bounds.minX),
          minY: Math.min(union.minY, bounds.minY),
        }
      : { ...bounds };
  }

  return union;
};

const compareSnapLines = (left: SnapLine, right: SnapLine) =>
  left.value - right.value;

const isSnapCandidate = (editor: Editor, node: NodeDocument) => {
  if (isArtboardNode(node)) {
    return true;
  }

  const parent =
    node.parentId === "root" ? null : editor.nodes.get(node.parentId);

  return node.parentId === "root" || isArtboardNode(parent);
};

const addBoundsLines = (targets: SnapTargets, bounds: SnapBounds) => {
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;

  for (const value of [bounds.minX, centerX, bounds.maxX]) {
    targets.x.push({ end: bounds.maxY, start: bounds.minY, value });
  }

  for (const value of [bounds.minY, centerY, bounds.maxY]) {
    targets.y.push({ end: bounds.maxX, start: bounds.minX, value });
  }
};
