import type { Editor } from "@punchpress/engine";
import { normalizeDesktopDocument } from "@/platform/web-document-files";
import { normalizeDesktopFolder } from "@/platform/web-folder-workspace";

export const getSvgImportTargetCenter = (editor: Editor) => {
  return editor.viewport.getCenter?.() || editor.viewport.getDefaultCenter();
};

export const normalizeOpenedDocumentInput = (rawOpenedDocument: unknown) => {
  if (!rawOpenedDocument || typeof rawOpenedDocument !== "object") {
    return null;
  }

  const rawKind =
    "kind" in rawOpenedDocument ? rawOpenedDocument.kind : undefined;
  return rawKind === "folder"
    ? normalizeDesktopFolder(
        rawOpenedDocument as Parameters<typeof normalizeDesktopFolder>[0]
      )
    : normalizeDesktopDocument(
        rawOpenedDocument as Parameters<typeof normalizeDesktopDocument>[0]
      );
};
