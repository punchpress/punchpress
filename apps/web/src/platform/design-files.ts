import type { Editor } from "@punchpress/engine";
import { rememberBrowserRecentDocument } from "./browser-recent-documents";
import { renderDesignPreview } from "./svg-preview";
import type { PunchDocumentHandle } from "./web-document-files-types";

const toOwnedArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
  if (
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength
  ) {
    return bytes.buffer;
  }

  return bytes.slice().buffer;
};

export const encodeDesign = async (editor: Editor, name: string) => {
  const bytes = await editor.document.design.save(name, renderDesignPreview);
  return new Blob([toOwnedArrayBuffer(bytes)], { type: "application/zip" });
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
    const bytes = await editor.document.design.save(name, renderDesignPreview);
    return desktop.saveDocument({
      fileHandle: handle,
      defaultFileName: name + ".design",
      contents: toOwnedArrayBuffer(bytes),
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
