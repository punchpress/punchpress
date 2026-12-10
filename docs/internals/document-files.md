---
summary: Explains `.punch` load/save ownership across schema file and package helpers, editor snapshots and document actions, workspace tabs, browser files, desktop files, and recent documents.
read_when:
  - changing document load, save, serialize, package asset resolution, tab file identity, recent documents, or browser/Electron file adapters
  - debugging a file-backed tab that loses dirty state, basename, file handle, or recent-document identity
---

# Document Files

Document files span schema, engine, workspace, and platform layers.

## Flow

1. Platform opens or saves bytes.
2. Schema reads or writes the `.punch` ZIP (`package.ts`), parses the v1 file
   or converts a legacy one, migrates, and validates (`parsePunchFile`,
   `serializePunchFile`). Package asset entries become data URLs on read and
   go back to entries on write.
3. Engine loads the parsed snapshot into `editor.store`, replacing every lane
   (drawing and comments) without an undo step, then clears history and marks
   the document saved. Serialization writes all lanes; the drawing comes from
   the current nodes, with resident raster pixels flushed in the async path,
   and only referenced assets are kept.
4. Workspace tabs own active editor, dirty status, basename, and file identity.
5. Recent documents track file-backed documents only.

`editor.getSnapshot()` / `loadSnapshot()` cover the `main` lane only (tldraw
`TLEditorSnapshot`): they hand off drawing state and leave comments alone.
`loadDocument` returns `missingFonts` from `getMissingFonts()`.

Browser file-backed tabs compare `FileSystemFileHandle.isSameEntry()` when a
native handle is available. File names are display labels, not identity keys;
browser opens without a handle cannot be deduplicated.

The save command captures a history checkpoint before asynchronously serializing
the tab's editor, including resident raster pixels. On success it marks that
checkpoint saved for the same editor; edits made during serialization or writing
remain dirty, including after Save As changes the tab's file identity. A canceled
or failed write does not change the baseline or identity.

## Boundaries

- Schema owns the format, migrations, and packaging.
- Engine owns the record store, snapshots, and save checkpoints.
- Workspace owns tab lifecycle.
- Platform owns file handles, dialogs, and recent document storage.
- Scratchpad autosave is not a file-backed save flow.

For the file and package contracts, see [Punch format](../reference/punch-format.md)
and [Punch package](../reference/punch-package.md).
