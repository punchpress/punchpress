---
summary: Explains host font faces, local font discovery, font catalog state, font byte loading, default font resolution, preview state, and missing-font export safeguards.
read_when:
  - changing font manager behavior, host `fontFaces`, local font platform adapters, font picker previews, default font resolution, or missing-font dialogs
  - debugging mismatched text layout between load, edit, render, and export paths
---

# Font Loading

Fonts cross platform and engine boundaries.

## Flow

1. Platform lists local fonts from browser `queryLocalFonts` or Electron.
2. Engine stores a local font catalog and resolves defaults.
3. Text nodes reference local font descriptors.
4. Font bytes load when geometry, preview, or export needs them.
5. Unloaded text uses a canvas-only preview until its original font bytes load.
6. Unresolved fonts block export when output fidelity would change.

The web editor registers the bundled Source Sans Pro descriptor with
`editor.nodes.fonts.setBundled` and supplies its bytes through the font loader before
it asks the host for local fonts. This gives new text a stable, usable default
while preserving local descriptors for loaded documents.

## Host Font Faces

`new Editor({ fontFaces })` takes `PunchFontFace[]` (tldraw `TLFontFace`:
`family`, `src: { url, format? }`, optional `weight`, `style`). Byte loading
checks them before the local font loader. A text font matches a face by one
key: lower-cased family plus the CSS weight and style parsed from its
subfamily (`"Bold Italic"` → `700 italic`).
`editor.nodes.fonts.getMissing()` lists document fonts that neither the local catalog nor a
face provides.

## Discovery

The virtualized list uses browser font faces for visible specimens. Audition loads the chosen outline font and publishes a transient text node on the interaction channel. The canvas builds preview geometry against the original placement. Serialization, sync, undo, exports and the inspector continue to use committed nodes. A late load can only display the current candidate for the same selected source node.

The glyph grid reads the font’s Unicode cmap. Single and alternate GSUB lookups supply per-character choices, including stylistic sets and figure variants where provided. Layout resolves the saved choice against the original character on every render, including warped output. Changing faces clears face-specific choices and retains spacing adjustments. Contextual shaping and multi-character ligatures are outside this picker.

## Rules

- Text remains editable even when a font is missing.
- Document load never substitutes a font descriptor. Only an explicit text
  property change does that.
- Catalog state distinguishes unrequested or denied access from a ready catalog
  that confirms a missing font. A later catalog update preloads original fonts
  and invalidates text geometry without changing document history.
- Preview text is never used by the export path.
- Font-dependent warp controls stay disabled while a saved font is unresolved;
  the flat fallback preview does not claim to render a warp.
- React font pickers consume engine font state; they do not own font resolution.
