import {
  type Editor,
  shouldIgnoreGlobalShortcutTarget,
} from "@punchpress/engine";
import {
  PUNCH_CLIPBOARD_HTML_ATTRIBUTE,
  PUNCH_CLIPBOARD_MIME_TYPE,
  parseClipboardContent,
  serializeClipboardContent,
} from "@punchpress/punch-schema";
import { useEffect } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useContainer } from "@/embed/container-context";
import { importImageFile, isSupportedImageFile } from "@/platform/image-import";
import { writePixelClipboard } from "./pixel-clipboard";

interface ClipboardContent {
  nodes: Array<{ text?: string; type: string }>;
}

const getClipboardText = (content: ClipboardContent) => {
  return content.nodes
    .filter((node) => node.type === "text")
    .map((node) => node.text ?? "")
    .join("\n")
    .trim();
};

const createClipboardHtml = (content: unknown) => {
  return `<div ${PUNCH_CLIPBOARD_HTML_ATTRIBUTE}="${encodeURIComponent(
    serializeClipboardContent(content)
  )}"></div>`;
};

const getClipboardContentFromHtml = (html: string) => {
  if (typeof html !== "string" || html.length === 0) {
    return null;
  }

  const match = html.match(
    new RegExp(`${PUNCH_CLIPBOARD_HTML_ATTRIBUTE}="([^"]+)"`)
  );

  if (!match?.[1]) {
    return null;
  }

  try {
    return parseClipboardContent(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
};

const hasClipboardFiles = (clipboardData: DataTransfer) => {
  return Array.from(clipboardData?.items || []).some((item) => {
    return item.kind === "file";
  });
};

const getClipboardImageFile = (clipboardData: DataTransfer) => {
  const files = Array.from(clipboardData.items || [])
    .filter((item) => item.kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);

  return files.find(isSupportedImageFile) || null;
};

const pasteClipboardImage = async ({
  editor,
  file,
  isActive,
  showToast,
}: {
  editor: Editor;
  file: File | null;
  isActive: () => boolean;
  showToast: ReturnType<typeof useShowToast>;
}) => {
  const targetCenter = editor.getViewportCenter();

  if (!(file && targetCenter)) {
    return;
  }

  try {
    const node = await importImageFile({ file, targetCenter });
    if (isActive()) {
      editor.insertNodes([node], { at: targetCenter });
    }
  } catch (error) {
    console.error(error);
    showToast({
      message: `Import image failed: ${
        error instanceof Error ? error.message : "Unknown file error."
      }`,
      priority: "high",
      type: "error",
    });
  }
};

// Clipboard events fire on the owner document; only the focused editor of
// several on a page handles them.
export const useEditorClipboardEvents = (editor: Editor) => {
  const container = useContainer();
  const showToast = useShowToast();

  useEffect(() => {
    const ownerDocument = container.ownerDocument;
    let active = true;

    // Only the focused editor of several on a page handles clipboard events.
    const isEditorTarget = (event: ClipboardEvent) =>
      editor.getIsFocused() &&
      !(editor.editingNodeId || shouldIgnoreGlobalShortcutTarget(event.target));

    const handleCopy = (event: ClipboardEvent) => {
      if (
        !isEditorTarget(event) ||
        writePixelClipboard(editor, event, "copy", createClipboardHtml) ||
        editor.selectedNodeIds.length === 0
      ) {
        return;
      }

      const content = editor.copySelection();
      if (!(content && event.clipboardData)) {
        return;
      }

      event.preventDefault();
      event.clipboardData.setData(
        PUNCH_CLIPBOARD_MIME_TYPE,
        serializeClipboardContent(content)
      );
      event.clipboardData.setData("text/html", createClipboardHtml(content));
      event.clipboardData.setData(
        "text/plain",
        getClipboardText(content) || " "
      );
    };

    // Cut claims only Pixel Selections; nodes have no cut command yet.
    const handleCut = (event: ClipboardEvent) => {
      if (isEditorTarget(event)) {
        writePixelClipboard(editor, event, "cut", createClipboardHtml);
      }
    };

    const handlePaste = (event: ClipboardEvent) => {
      if (
        !editor.getIsFocused() ||
        editor.editingNodeId ||
        shouldIgnoreGlobalShortcutTarget(event.target) ||
        !event.clipboardData
      ) {
        return;
      }

      const internalContent =
        event.clipboardData.getData(PUNCH_CLIPBOARD_MIME_TYPE) ||
        getClipboardContentFromHtml(event.clipboardData.getData("text/html"));

      if (internalContent) {
        event.preventDefault();
        editor.pasteClipboardContent(
          typeof internalContent === "string"
            ? parseClipboardContent(internalContent)
            : internalContent
        );
        return;
      }

      if (hasClipboardFiles(event.clipboardData)) {
        event.preventDefault();
        const file = getClipboardImageFile(event.clipboardData);
        void pasteClipboardImage({
          editor,
          file,
          isActive: () => active,
          showToast,
        });
        return;
      }

      const text = event.clipboardData.getData("text/plain");
      if (typeof text !== "string" || text.trim().length === 0) {
        return;
      }

      event.preventDefault();
      editor.pasteText(text);
    };

    ownerDocument.addEventListener("copy", handleCopy);
    ownerDocument.addEventListener("cut", handleCut);
    ownerDocument.addEventListener("paste", handlePaste);

    return () => {
      active = false;
      ownerDocument.removeEventListener("copy", handleCopy);
      ownerDocument.removeEventListener("cut", handleCut);
      ownerDocument.removeEventListener("paste", handlePaste);
    };
  }, [container, editor, showToast]);
};
