import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getNodePlacementCapabilities } from "../node-placement";
import type { Point } from "../primitives/geometry-types";
import { getArtboardParentPatch } from "./artboard-parent";
import { fitFirstAddedNode, shouldFitFirstAddedNode } from "./first-add-fit";
import {
  beginShapePlacement,
  type NodePlacementSession,
} from "./shape-placement";

const beginVectorPlacement = (
  editor: Editor,
  { point }: { point: Point }
): NodePlacementSession | null => {
  editor.tools.textEditing.finishIfNeeded();

  const historyMark = editor.history.mark("add vector");
  if (!historyMark) {
    return null;
  }
  const shouldFit = shouldFitFirstAddedNode(editor);

  return {
    cancel: () => {
      editor.tools.setActive("pointer");
      return editor.history.revertToMark(historyMark);
    },
    complete: () => {
      const nodeId = editor.getState().addVectorNode(point, {
        activatePointer: false,
        patch: getArtboardParentPatch(editor, point) || undefined,
      });

      if (!nodeId) {
        editor.history.revertToMark(historyMark);
        editor.tools.setActive("pointer");
        return false;
      }

      editor.tools.setActive("pointer");
      const didCommit = editor.history.commit(historyMark);

      if (shouldFit) {
        fitFirstAddedNode(editor, nodeId);
      }

      return didCommit;
    },
    update: () => false,
  };
};

const beginArtboardPlacement = (
  editor: Editor,
  { point }: { point: Point }
): NodePlacementSession | null => {
  editor.tools.textEditing.finishIfNeeded();

  const historyMark = editor.history.mark("add artboard");
  if (!historyMark) {
    return null;
  }
  const shouldFit = shouldFitFirstAddedNode(editor);

  return {
    cancel: () => {
      editor.tools.setActive("pointer");
      return editor.history.revertToMark(historyMark);
    },
    complete: () => {
      const nodeId = editor.getState().addArtboardNode(point, {
        activatePointer: false,
      });

      if (!nodeId) {
        editor.history.revertToMark(historyMark);
        editor.tools.setActive("pointer");
        return false;
      }

      editor.tools.setActive("pointer");
      const didCommit = editor.history.commit(historyMark);

      if (shouldFit) {
        fitFirstAddedNode(editor, nodeId);
      }

      return didCommit;
    },
    update: () => false,
  };
};

export const beginNodePlacement = (
  editor: Editor,
  {
    point = undefined,
    shape = undefined,
    type = undefined,
  }: {
    point?: Point;
    shape?: ShapeKindDocument;
    type?: string;
  } = {}
): NodePlacementSession | null => {
  const placementCapabilities = getNodePlacementCapabilities(type);

  if (!(placementCapabilities && point)) {
    return null;
  }

  if (type === "shape" && placementCapabilities.mode === "box-drag") {
    return beginShapePlacement(editor, {
      point,
      shape: shape || editor.tools.nextShapeKind,
    });
  }

  if (type === "vector" && placementCapabilities.mode === "click") {
    return beginVectorPlacement(editor, { point });
  }

  if (type === "artboard" && placementCapabilities.mode === "click") {
    return beginArtboardPlacement(editor, { point });
  }

  return null;
};
