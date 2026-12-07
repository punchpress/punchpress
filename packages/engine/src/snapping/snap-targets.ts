import { getAncestorNodeIds, isArtboardNode } from "../nodes/node-tree";

export interface SnapBounds {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

/** A snappable line: `value` on one axis, spanning `start`..`end` on the other. */
export interface SnapLine {
  end: number;
  start: number;
  value: number;
}

export interface SnapTargets {
  x: SnapLine[];
  y: SnapLine[];
}

/**
 * Collects edges and centers of artboards and top-level objects (root or
 * artboard children) that are not part of the moving set. Ancestors of the
 * moving nodes are skipped unless they are artboards, since their bounds
 * follow the drag.
 */
export const getSnapTargets = (editor, movingNodeIds: string[]) => {
  const excluded = new Set(movingNodeIds);
  const movingAncestors = new Set(
    movingNodeIds.flatMap((nodeId) => getAncestorNodeIds(editor.nodes, nodeId))
  );
  const targets: SnapTargets = { x: [], y: [] };

  for (const node of editor.nodes) {
    if (
      excluded.has(node.id) ||
      (movingAncestors.has(node.id) && !isArtboardNode(node)) ||
      !isSnapCandidate(editor, node) ||
      !editor.isNodeEffectivelyVisible(node.id)
    ) {
      continue;
    }

    const bounds = getNodeSnapBounds(editor, node.id);

    if (bounds) {
      addBoundsLines(targets, bounds);
    }
  }

  return targets;
};

/** World-space axis-aligned bounds of a node's selection frame. */
export const getNodeSnapBounds = (editor, nodeId: string): SnapBounds | null => {
  const bounds = editor.getNodeSelectionFrame(nodeId)?.bounds;

  if (!bounds) {
    return null;
  }

  const rotation = editor.getNode(nodeId)?.transform?.rotation ?? 0;

  return rotation ? getRotatedBounds(bounds, rotation) : bounds;
};

export const getUnionSnapBounds = (editor, nodeIds: string[]) => {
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

const isSnapCandidate = (editor, node) => {
  if (isArtboardNode(node)) {
    return true;
  }

  const parent = node.parentId === "root" ? null : editor.getNode(node.parentId);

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

const getRotatedBounds = (bounds: SnapBounds, rotation: number) => {
  const radians = (rotation * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const halfWidth = (bounds.maxX - bounds.minX) / 2;
  const halfHeight = (bounds.maxY - bounds.minY) / 2;
  const extentX = Math.abs(halfWidth * cos) + Math.abs(halfHeight * sin);
  const extentY = Math.abs(halfWidth * sin) + Math.abs(halfHeight * cos);

  return {
    maxX: centerX + extentX,
    maxY: centerY + extentY,
    minX: centerX - extentX,
    minY: centerY - extentY,
  };
};
