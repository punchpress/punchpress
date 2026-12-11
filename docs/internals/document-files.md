---
summary: Explains SVG-first editable file and plain-folder workspace load/save ownership across schema helpers, engine snapshots and SVG hydration, workspace tabs, browser/desktop files, shadow recovery, and project-local fonts.
read_when:
  - changing document load, save, serialize, SVG hydration, folder workspaces, project-local fonts, tab file identity, recent documents, or browser/Electron file adapters
  - debugging a file-backed or folder-backed tab that loses dirty state, basename, file handle, or recent-document identity
---

# Document Files

Document files span schema, engine, workspace, and platform layers.

## Formats

- **Standalone editable `.svg`** — Dual-layer SVG with `xmlns:punch="https://punchpress.app/ns/1"`, top-of-file preservation comment, baked standard SVG visual elements, and inline per-node `punch:*` attributes plus `punch:source-hash` and `punch:render-hash`. Inline raster images and layer masks are stored once in `<image href="data:...">` / `<feImage href="data:...">` and never duplicated.
- **Plain-folder workspace** — A directory containing `punchpress.json` (`schema: "punchpress/workspace@1"`), one standalone `<frame-slug>.svg` per Frame, optional `pasteboard.svg` for loose root-level objects, optional `comments.json`, content-addressed `assets/<sha256>.png|jpg`, and project-local `fonts/<sha256>.otf|ttf`.

## Flow

1. Platform opens or saves `.svg` text or folder workspace entries (`web-document-files.ts`, `web-folder-workspace.ts`, `document-files.ts`, `workspace-folders.ts`).
2. When opening an `.svg` or folder, sibling `./fonts/*.{otf,ttf}` files are registered on the editor via `editor.setProjectFonts(...)` before falling back to system fonts.
3. Engine hydrates PunchPress `punch:*` nodes (re-baking visuals if `punch:source-hash` changed, preserving external vector edits cleanly if `punch:render-hash` changed), permissively imports standard SVG elements without `punch:*`, and loads the resulting snapshot into `editor.store` without an undo step.
4. Saving (`saveDocumentSvgAsync` / `buildFolderWorkspaceAsync`) never throws `MissingDocumentFontsError`: unresolved text nodes preserve their previously baked `<path>` subtree (or empty visuals) while keeping all `punch:*` attributes intact.
5. On save, a lightweight shadow recovery snapshot (with raw raster bytes stripped) is stored in IndexedDB (`shadow-recovery.ts`) keyed by file identity so PunchPress can offer recovery if an external tool strips `punch:*`.
6. Workspace tabs own active editor, dirty status, basename, storage kind (`svg` or `folder`), and file/directory identity. Recent documents track file-backed and folder-backed workspaces.

`editor.getSnapshot()` / `loadSnapshot()` cover the `main` lane only: they hand off drawing state and leave comments alone.

The save command captures a history checkpoint before asynchronously serializing the tab's editor, including resident raster pixels. On success it marks that checkpoint saved for the same editor; edits made during serialization or writing remain dirty. A canceled or failed write does not change the baseline or identity.

## Boundaries

- Schema owns the record schema, `punch:*` node attribute codecs, SHA-256 content-addressing helpers, and `punchpress.json` manifest validation.
- Engine owns the record store, dual-layer SVG save/parse, three-tier folder workspace loading, project-local font loading, and save checkpoints.
- Workspace owns tab lifecycle.
- Platform owns file/directory handles, dialogs, shadow recovery persistence, and recent document storage.
- Scratchpad autosave is not a file-backed save flow.
