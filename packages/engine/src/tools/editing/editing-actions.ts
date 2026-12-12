import {
  ROOT_PARENT_ID,
  type ShapeKindDocument,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import type { NodePatch } from "../../document/state/store/editor-store-types";
import type { Editor } from "../../editor";
import { createDefaultArtboardNode } from "../../nodes/artboard/model";
import { createDefaultPathNode } from "../../nodes/path/model";
import { getArtboardParentPatch } from "../../nodes/placement/artboard-parent";
import {
  getErgonomicShapePatch,
  getErgonomicTextPatch,
} from "../../nodes/placement/ergonomic-starter-size";
import {
  fitFirstAddedNode,
  shouldFitFirstAddedNode,
} from "../../nodes/placement/first-add-fit";
import { getContrastTextPatch } from "../../nodes/placement/text-contrast-fill";
import type { Point } from "../../nodes/primitives/geometry-types";
import { createDefaultNode } from "../../nodes/text/model";
import { getTextNodePlacementOrigin } from "../../nodes/text/text-placement";

export const addArtboardNode = (editor: Editor, point?: Point | null) => {
  finishEditingIfNeeded(editor);
  const defaultNode = createDefaultArtboardNode();
  let nodeId: string | null = null;
  const shouldFit = shouldFitFirstAddedNode(editor);

  editor.run(() => {
    nodeId = editor.getState().addArtboardNode(
      point || {
        x: defaultNode.transform.x,
        y: defaultNode.transform.y,
      }
    );
  });

  if (shouldFit && nodeId) {
    fitFirstAddedNode(editor, nodeId);
  }

  return nodeId;
};

export const addShapeNode = (
  editor: Editor,
  point?: Point | null,
  shape?: ShapeKindDocument | null
) => {
  finishEditingIfNeeded(editor);
  const resolvedShape = shape || editor.nextShapeKind;
  let nodeId: string | null = null;
  const shouldFit = shouldFitFirstAddedNode(editor);

  editor.run(() => {
    nodeId = editor.getState().addShapeNode(point, resolvedShape, {
      patch: mergePlacementPatches(
        getArtboardParentPatch(editor, point),
        getErgonomicShapePatch(editor, point, resolvedShape)
      ),
    });
  });

  if (shouldFit && nodeId) {
    fitFirstAddedNode(editor, nodeId);
  }
};

export const addTextNode = (editor: Editor, point?: Point | null) => {
  finishEditingIfNeeded(editor);
  const font = editor.getDefaultFont();
  const nodePatch = mergePlacementPatches(
    getArtboardParentPatch(editor, point),
    getErgonomicTextPatch(editor, point),
    getContrastTextPatch(editor, point)
  );
  const shouldFit = shouldFitFirstAddedNode(editor);
  const placementOrigin = point
    ? getTextNodePlacementOrigin(
        nodePatch
          ? ({ ...createDefaultNode(font), ...nodePatch } as TextNodeDocument)
          : createDefaultNode(font),
        point,
        editor.fonts.getLoadedFont(font)
      )
    : point;

  editor.editingHistoryMark = editor.markHistoryStep("add text");
  const nodeId = editor.getState().addTextNode(placementOrigin, font, {
    patch: nodePatch,
  });

  if (shouldFit && nodeId && !point) {
    fitFirstAddedNode(editor, nodeId);
  }

  return nodeId;
};

export const addVectorNode = (editor: Editor, point?: Point | null) => {
  finishEditingIfNeeded(editor);
  const defaultNode = createDefaultPathNode(ROOT_PARENT_ID);
  let nodeId: string | null = null;
  const shouldFit = shouldFitFirstAddedNode(editor);

  editor.run(() => {
    nodeId = editor.getState().addVectorNode(
      point || {
        x: defaultNode.transform.x,
        y: defaultNode.transform.y,
      },
      {
        patch: getArtboardParentPatch(editor, point) ?? undefined,
      }
    );
  });

  if (shouldFit && nodeId) {
    fitFirstAddedNode(editor, nodeId);
  }
};

export const cancelEditing = (editor: Editor) => {
  editor.getState().cancelEditing();
  commitEditingHistoryStep(editor);
  editor.getState().setActiveTool("pointer");
};

export const commitEditing = (editor: Editor) => {
  editor.getState().commitEditing();
};

export const finalizeEditing = (editor: Editor) => {
  commitEditing(editor);
  commitEditingHistoryStep(editor);
  editor.getState().setActiveTool("pointer");
};

export const setActiveTool = (editor: Editor, toolId: string) => {
  if (!editor.tools.has(toolId)) {
    return;
  }

  const previousToolId = editor.activeTool;

  if (toolId !== editor.activeTool) {
    editor.currentTool.onDeactivate?.({
      nextToolId: toolId,
    });
  }

  if (toolId !== "text" && editor.editingNodeId) {
    finalizeEditing(editor);
  }

  editor.getState().setActiveTool(toolId);

  if (toolId !== previousToolId) {
    editor.currentTool.onActivate?.({
      previousToolId,
    });
  }
};

export const setEditingText = (editor: Editor, value: string) => {
  editor.getState().setEditingText(value);
};

export const startEditing = (editor: Editor, node: TextNodeDocument) => {
  if (editor.editingNodeId && editor.editingNodeId !== node.id) {
    finalizeEditing(editor);
  }

  if (!editor.editingHistoryMark) {
    editor.editingHistoryMark = editor.markHistoryStep("edit text");
  }

  editor.getState().startEditing(node);
};

export const finishEditingIfNeeded = (editor: Editor) => {
  if (!editor.editingNodeId) {
    return;
  }

  finalizeEditing(editor);
};

const commitEditingHistoryStep = (editor: Editor) => {
  if (!editor.editingHistoryMark) {
    return;
  }

  editor.commitHistoryStep(editor.editingHistoryMark);
  editor.editingHistoryMark = null;
};

const mergePlacementPatches = (
  ...patches: (NodePatch | null | undefined)[]
): NodePatch | undefined => {
  const mergedPatch: NodePatch = Object.assign({}, ...patches.filter(Boolean));

  return Object.keys(mergedPatch).length > 0 ? mergedPatch : undefined;
};
