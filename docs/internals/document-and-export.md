---
summary: Explains native .design documents, dual-layer SVG and plain-folder workspace load/save, clipboard ownership, and the SVG/PNG production export pipeline including masks and clip groups.
read_when:
  - changing document load, save, SVG hydration, folder workspaces, shadow recovery, clipboard actions, or `packages/engine/src/document/export.ts`
  - debugging dirty state, file identity, exported bounds, artboard crop, masks, clip groups, or paste offsets
---

# Document, Clipboard & Export

## Editable File Formats & Save Flow

- **Native designs:** `editor.document.design` maps the workspace to the versioned
  `@punchpress/design-format` archive. Validate the complete binary before
  hydration. Each frame has one SVG and shared images and fonts are stored
  once. Carry original sources and revisions across edits. Preserve renders
  and print outputs only while their artwork is unchanged. The selected cover
  is part of the save checkpoint. The platform renders its optional PNG.
- **Standalone editable `.svg`:** Dual-layer SVG (`xmlns:punch="https://punchpress.app/ns/1"`) with baked standard SVG visuals plus inline `punch:*` attributes, `punch:source-hash`, and `punch:render-hash`. Inline rasters and masks are stored once in `<image href="data:...">` / `<feImage href="data:...">`.
- **Plain-folder workspace:** Directory with `punchpress.json` (`schema: "punchpress/workspace@1"`), one `<frame-slug>.svg` per Frame, optional `pasteboard.svg` and `comments.json`, content-addressed `assets/<sha256>.png|jpg`, and project-local `fonts/<sha256>.otf|ttf`.

1. Platform opens/saves `.design` bytes, `.svg` text or folder entries (`web-document-files.ts`, `web-folder-workspace.ts`, Electron `document-files.ts`, `workspace-folders.ts`).
2. Sibling `./fonts/*.{otf,ttf}` files register via `editor.nodes.fonts.setProject(...)` before system fonts.
3. Engine hydrates `punch:*` nodes (re-baking if `punch:source-hash` changed, preserving external vector edits if `punch:render-hash` changed), permissively imports plain SVG elements, and loads into `editor.store` without an undo step.
4. Saving (`saveDocumentSvgAsync` / `buildFolderWorkspaceAsync`) never throws `MissingDocumentFontsError`: unresolved text preserves previously baked `<path>` visuals and all `punch:*` attributes.
5. On save, a lightweight shadow recovery snapshot (raster bytes stripped) is saved to IndexedDB (`shadow-recovery.ts`) keyed by file identity.
6. Save captures a history checkpoint before async serialization (including resident raster pixels) and marks that checkpoint saved only on success for the same editor; edits made mid-save remain dirty.
7. `editor.document.getSnapshot()` / `loadSnapshot()` cover the `main` lane only (leaving comments untouched).

Editable saves and exports reuse the original embedded JPEG or PNG while
its pixels are unchanged. A painted layer encodes as PNG with its retained
source and edited regions positioned in layer coordinates. Moving a layer
does not require a new encoding.

## Clipboard Ownership

- Browser/React captures clipboard events while focused outside text inputs; engine clipboard actions interpret payloads (PunchPress-owned editable payloads beat generic representations), mint fresh node ids on every paste, and step repeated same-document paste offsets into visible canvas space.

## Production Export Pipeline

- Engine `document/export.ts` and `document/svg-export/` walk the node tree in paint order from durable document state (excluding hidden nodes and transient overlays).
- `@punchpress/render` owns SVG-to-pixels (`rasterizeSvg`, PNG metadata) for both in-app Export and the headless CLI ([SVG export & render](../reference/svg-export.md)).
- Artboard export crops to the selected artboard. Layer export includes the selected subtrees and their masks and effects in paint order.
- The web export dialog plans one file per source and size. It prioritizes the active preview, caches source SVGs, decoded images, rendered canvases, raw encoded bytes, and final blobs across setting changes, and opens save pickers immediately while deduplicating with in-flight preparation. Desktop batch export chooses the destination folder first (`document:choose-export-directory`) and writes files concurrently with exclusive creation (`document:write-export-batch`).
- **SVG mask & clip structure:** Each node is one layer (masked content → shadow filter → opacity → transform) with one id allocator per export. `masks/mask-plan.ts` resolves layer/vector masks and sibling clip groups:
  - Layer masks emit an alpha `<mask>` via one filter (`feImage` at mask bounds, `outside` fill, Gaussian blur `σ = feather / 2`, density); unpainted masks use uniform alpha.
  - Hard vector masks (`density: 1`, `feather: 0`, non-inverted) emit `<clipPath>`; otherwise an alpha `<mask>`.
  - Clip groups composite the clipped stack `atop` the base using one filter whose `feImage` references the base's masked content by id (shifted back by subregion origin to match Chromium's element `feImage` placement). Base shadows paint underneath unclipped.

## Desktop Send To

A Design destination writes one native document for the entire editable canvas.
The delivery copy includes a native-size PNG render for each selected top-level
frame. Keep valid print outputs for those frames. Omit renders and print outputs
for all other frames, even if an earlier delivery had them. The cover and preview
never select artwork. A delivery does not change the working file or its saved
state. If the canvas changes while rendering, cancel the delivery.

Commands receive a temporary directory via `{dir}` or a final argument.
A folder receives the files directly with numbered names on collision.
Existing SVG and PNG bundle commands keep their output until reconfigured.
