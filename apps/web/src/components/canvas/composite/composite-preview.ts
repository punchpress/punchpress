import {
  type CompositeNode,
  type CompositeUnit,
  type Editor,
  getCompositePlan,
} from "@punchpress/engine";

export const getUnitNodes = (unit: CompositeUnit): CompositeNode[] =>
  unit.kind === "node" ? [unit.node] : [unit.base, ...unit.clipped];

export const getCompositePreview = (editor: Editor, unit: CompositeUnit) => {
  const preview = editor.selectionDragPreview;

  if (!preview) {
    return null;
  }

  const unitIds = new Set(getUnitNodeIds(unit));
  const moving = getPreviewNodeIds(preview).filter((nodeId) =>
    unitIds.has(nodeId)
  );

  if (moving.length === 0) {
    return null;
  }

  const nodeUpdate = preview.resize?.nodeUpdate;

  if (nodeUpdate && preview.nodeIds?.length === 1) {
    const resized = getCompositePlan(editor, getUnitNodes(unit)[0].id, {
      nodeId: preview.nodeIds[0],
      nodeUpdate,
    });

    return resized
      ? { ids: new Set(moving), matrix: null, unit: resized.unit }
      : null;
  }

  const matrix = getPreviewMatrix(preview);
  const ids = new Set(moving);

  return matrix
    ? {
        ids: new Set(
          moving.filter((nodeId) => !hasAncestorIn(editor, nodeId, ids))
        ),
        matrix,
        unit: null,
      }
    : null;
};

const getPreviewNodeIds = (
  preview: NonNullable<Editor["selectionDragPreview"]>
): string[] => [
  ...(preview.nodeIds ?? []),
  ...(preview.resize ? (preview.effectiveNodeIdSet ?? []) : []),
];

const getUnitNodeIds = (unit: CompositeUnit): string[] =>
  getUnitNodes(unit).flatMap((node) => [
    node.id,
    ...(node.content.kind === "group"
      ? node.content.units.flatMap(getUnitNodeIds)
      : []),
  ]);

const hasAncestorIn = (
  editor: Editor,
  nodeId: string,
  ids: ReadonlySet<string>
) => {
  for (
    let parentId = editor.getNode(nodeId)?.parentId;
    parentId;
    parentId = editor.getNode(parentId)?.parentId
  ) {
    if (ids.has(parentId)) {
      return true;
    }
  }

  return false;
};

const getPreviewMatrix = (
  preview: NonNullable<Editor["selectionDragPreview"]>
): DOMMatrix | null => {
  if (preview.resize) {
    const { anchorCanvas: anchor, scale } = preview.resize;

    return anchor && typeof scale === "number" && Number.isFinite(scale)
      ? new DOMMatrix()
          .translate(anchor.x, anchor.y)
          .scale(scale)
          .translate(-anchor.x, -anchor.y)
      : null;
  }

  if (preview.rotate) {
    const rotate = preview.rotate as {
      center?: { x: number; y: number };
      centerCanvas?: { x: number; y: number };
      deltaRotation?: number;
    };
    const center = rotate.centerCanvas ?? rotate.center;

    return center
      ? new DOMMatrix()
          .translate(center.x, center.y)
          .rotate(rotate.deltaRotation ?? 0)
          .translate(-center.x, -center.y)
      : null;
  }

  return preview.delta
    ? new DOMMatrix().translate(preview.delta.x || 0, preview.delta.y || 0)
    : null;
};
