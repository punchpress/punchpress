import type { ClipboardContent } from "@punchpress/punch-schema";
import { offsetCopiedMasks, withOutputMask } from "../../appearance";
import type { Editor } from "../../editor";
import { getSubtreeNodeIds } from "../../nodes";
import { getClipboardImage, pastePixels } from "../../raster";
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
  if (editor.selection.ids.length === 0) {
    return null;
  }

  resetPasteSequence(editor);
  const content = createClipboardContentState(
    editor.getState(),
    editor.selection.ids
  );

  return (
    content && {
      ...content,
      nodes: content.nodes.map((node) =>
        withOutputMask(
          editor,
          node.type === "image"
            ? getClipboardImage(editor.rasterSurface, node)
            : node
        )
      ),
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

  editor.tools.textEditing.finishIfNeeded();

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
    offsetCopiedMasks(editor, editor.selection.ids, offset);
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
    copyLayerPixels(editor, content.rootNodeIds, editor.selection.ids);
    offsetCopiedMasks(editor, editor.selection.ids, offset);
  });
};

const copyLayerPixels = (
  editor: Editor,
  sourceRootIds: readonly string[],
  copyRootIds: readonly string[]
) => {
  sourceRootIds.forEach((sourceRootId, index) => {
    const copyIds = getSubtreeNodeIds(editor.nodes.all, copyRootIds[index]);

    getSubtreeNodeIds(editor.nodes.all, sourceRootId).forEach(
      (sourceId, at) => {
        const source = editor.nodes.get(sourceId);
        const copy = editor.nodes.get(copyIds[at]);

        if (
          source?.type === "image" &&
          copy?.type === "image" &&
          editor.rasterSurface?.copySurface?.(source.id, copy.id)
        ) {
          editor.rasterCheckpoints.markChanged(copy.id);
        }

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
      }
    );
  });
};

export const pasteText = (editor: Editor, text: unknown) => {
  const nextText = normalizeClipboardText(text);

  if (nextText.length === 0) {
    return;
  }

  editor.tools.textEditing.finishIfNeeded();

  const point = getTextPastePoint(editor, `text:${nextText}`);

  editor.run(() => {
    editor
      .getState()
      .pasteText(nextText, editor.nodes.fonts.getDefault(), point);
  });
};
