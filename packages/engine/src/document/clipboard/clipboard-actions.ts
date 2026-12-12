import type { ClipboardContent } from "@punchpress/punch-schema";
import { offsetCopiedMasks } from "../../appearance/masks/mask-rebase";
import { withOutputMask } from "../../appearance/masks/mask-surfaces";
import type { Editor } from "../../editor";
import { getSubtreeNodeIds } from "../../nodes/node-tree";
import { pastePixels } from "../../raster/pixel-selection/pixel-layers";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";
import { createClipboardContentState } from "../state/store/clipboard-state";
import {
  getClipboardPasteOffset,
  getTextPastePoint,
  PASTE_STEP,
  resetPasteSequence,
} from "./clipboard-placement";

const normalizeClipboardText = (text: unknown) => {
  if (typeof text !== "string") {
    return "";
  }

  return text
    .replace(/\r\n?/g, "\n")
    .replace(/\s*\n+\s*/g, " ")
    .trim();
};

export const copySelection = (editor: Editor) => {
  if (editor.selectedNodeIds.length === 0) {
    return null;
  }

  resetPasteSequence(editor);
  const content = createClipboardContentState(
    editor.getState(),
    editor.selectedNodeIds
  );

  // Mask strokes since the last save live only in the source nodes'
  // resident planes, so the clipboard carries them encoded.
  return (
    content && {
      ...content,
      nodes: content.nodes.map((node) => withOutputMask(editor, node)),
    }
  );
};

export const pasteClipboardContent = (
  editor: Editor,
  content: ClipboardContent | null | undefined
) => {
  if (!content) {
    return;
  }

  finishEditingIfNeeded(editor);

  if (
    content.pixelPlaneId &&
    pastePixels(editor, { ...content, pixelPlaneId: content.pixelPlaneId })
  ) {
    return;
  }

  const offset = getClipboardPasteOffset(
    editor,
    content,
    JSON.stringify(content)
  );

  editor.run(() => {
    editor.getState().pasteClipboardContent(content, offset);
    offsetCopiedMasks(editor, editor.selectedNodeIds, offset);
  });
};

export const duplicateClipboardContent = (
  editor: Editor,
  nodeIds: readonly string[],
  {
    insertAfterSourceRoots = true,
    offset = { x: PASTE_STEP, y: PASTE_STEP },
    preserveRootParents = true,
  } = {}
) => {
  const content = createClipboardContentState(editor.getState(), nodeIds);

  if (!content) {
    return;
  }

  editor.run(() => {
    editor.getState().insertClipboardContent(content, {
      insertAfterSourceRoots,
      offset,
      preserveRootParents,
    });
    copyMaskPixels(editor, content.rootNodeIds, editor.selectedNodeIds);
    offsetCopiedMasks(editor, editor.selectedNodeIds, offset);
  });
};

// Duplicates keep their sources' unsaved mask strokes by copying the
// resident planes, which skips a PNG encode. Each copy's subtree mirrors
// its source's child order, so the two walks pair node for node.
const copyMaskPixels = (
  editor: Editor,
  sourceRootIds: readonly string[],
  copyRootIds: readonly string[]
) => {
  sourceRootIds.forEach((sourceRootId, index) => {
    const copyIds = getSubtreeNodeIds(editor.nodes, copyRootIds[index]);

    getSubtreeNodeIds(editor.nodes, sourceRootId).forEach((sourceId, at) => {
      const source = editor.getNode(sourceId);
      const copy = editor.getNode(copyIds[at]);

      if (
        source &&
        copy &&
        "mask" in source &&
        source.mask &&
        "mask" in copy &&
        copy.mask
      ) {
        editor.maskSurfaces.copy(source.id, source.mask, copy.id, copy.mask);
      }
    });
  });
};

export const pasteText = (editor: Editor, text: unknown) => {
  const nextText = normalizeClipboardText(text);

  if (nextText.length === 0) {
    return;
  }

  finishEditingIfNeeded(editor);

  const point = getTextPastePoint(editor, `text:${nextText}`);

  editor.run(() => {
    editor.getState().pasteText(nextText, editor.getDefaultFont(), point);
  });
};
