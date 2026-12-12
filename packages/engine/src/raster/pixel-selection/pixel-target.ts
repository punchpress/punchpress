import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getRasterTargetState } from "../../tools/brush-target";
import type { SelectionMask } from "./mask";
import type { SelectionPlane } from "./plane";

/** What a selection-aware pixel command edits: the active Raster under the selection. */
export type PixelTarget = {
  readonly mask: SelectionMask;
  readonly node: ImageNodeDocument;
  readonly plane: SelectionPlane;
  readonly revision: number;
};

/**
 * The visible selection plus the active layer when it is a visible,
 * unlocked Raster on the selection's plane. Null means the command is a
 * no-op, as it is in Quick Mask, where the selection is being edited.
 */
export const resolvePixelTarget = (editor: Editor): PixelTarget | null => {
  const selection = editor.pixelSelection;
  const mask = selection.isQuickMask ? null : selection.getMask();
  const plane = selection.getPlane();
  const target = getRasterTargetState(editor, { tool: "eraser" });

  if (!(mask && plane && selection.current && target.kind === "existing")) {
    return null;
  }

  const node = editor.getNode(target.nodeId);

  return node?.type === "image" && isOnPlane(editor, node, plane.id)
    ? { mask, node, plane, revision: selection.current.revision }
    : null;
};

/** True while `target` still names the live selection and layer. */
export const isPixelTargetCurrent = (editor: Editor, target: PixelTarget) =>
  editor.pixelSelection.current?.revision === target.revision &&
  editor.pixelSelection.getMask() === target.mask &&
  editor.getNode(target.node.id) === target.node;

export const isOnPlane = (
  editor: Editor,
  node: NodeDocument,
  planeId: string
) => {
  let current: NodeDocument | null | undefined = node;

  while (current) {
    if (current.id === planeId) {
      return true;
    }

    current =
      current.parentId && current.parentId !== "root"
        ? editor.getNode(current.parentId)
        : null;
  }

  return false;
};
