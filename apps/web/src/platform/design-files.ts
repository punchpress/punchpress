import type { Editor } from "@punchpress/engine";
import { rememberBrowserRecentDocument } from "./browser-recent-documents";
import { renderDesignPreview } from "./svg-preview";
import type { PunchDocumentHandle } from "./web-document-files-types";

export const encodeDesign = async (editor: Editor, name: string) => {
  const bytes = await editor.document.design.save(name, renderDesignPreview);
  return new Blob([new Uint8Array(bytes)], { type: "application/zip" });
};

export const writeDesignFile = async (
  editor: Editor,
  name: string,
  handle: NonNullable<PunchDocumentHandle>
) => {
  if (typeof handle === "string") {
    const desktop = window.electron?.documentFiles;
    if (!desktop || !handle.toLowerCase().endsWith(".design"))
      throw new Error("Choose a .design file.");
    return desktop.saveDocument({
      fileHandle: handle,
      defaultFileName: name + ".design",
      contents: await (await encodeDesign(editor, name)).arrayBuffer(),
    });
  }
  if (handle.kind !== "file" || !handle.name.toLowerCase().endsWith(".design"))
    throw new Error("Choose a .design file.");
  const blob = await encodeDesign(editor, name);
  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();
  await rememberBrowserRecentDocument(handle);
  return { fileName: handle.name, canceled: false };
};
