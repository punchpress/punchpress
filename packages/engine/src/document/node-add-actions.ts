import {
  ROOT_PARENT_ID,
  type ShapeKindDocument,
  type TextNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  createDefaultArtboardNode,
  createDefaultNode,
  createDefaultPathNode,
  fitFirstAddedNode,
  getArtboardParentPatch,
  getContrastTextPatch,
  getErgonomicShapePatch,
  getErgonomicTextPatch,
  getTextNodePlacementOrigin,
  type Point,
  shouldFitFirstAddedNode,
} from "../nodes";
import type { NodePatch } from "./state/store/editor-store-types";

export const addArtboardNode = (editor: Editor, point?: Point | null) => {
  editor.tools.textEditing.finishIfNeeded();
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
  editor.tools.textEditing.finishIfNeeded();
  const resolvedShape = shape || editor.tools.nextShapeKind;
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
  editor.tools.textEditing.finishIfNeeded();
  const font = editor.nodes.fonts.getDefault();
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

  editor.editingHistoryMark = editor.history.mark("add text");
  const nodeId = editor.getState().addTextNode(placementOrigin, font, {
    patch: nodePatch,
  });

  if (shouldFit && nodeId && !point) {
    fitFirstAddedNode(editor, nodeId);
  }

  return nodeId;
};

export const addVectorNode = (editor: Editor, point?: Point | null) => {
  editor.tools.textEditing.finishIfNeeded();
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

const mergePlacementPatches = (
  ...patches: (NodePatch | null | undefined)[]
): NodePatch | undefined => {
  const mergedPatch: NodePatch = Object.assign({}, ...patches.filter(Boolean));

  return Object.keys(mergedPatch).length > 0 ? mergedPatch : undefined;
};
