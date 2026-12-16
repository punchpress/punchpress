---
summary: Defines font descriptors, bundled defaults, local/platform font discovery, fallback previews, missing-font safeguards, and export blocking.
read_when:
  - changing local font loading, bundled default fonts, font picker previews, missing-font states, or export font checks
  - debugging text rendering differences across web, desktop, load, and export paths
---

# Fonts

Text nodes store local font descriptors (`family`, `fullName`, `postscriptName`,
`style`), not baked outlines, so designs remain editable with user-installed
fonts across web and desktop.

## Defaults & Platform Access

- PunchPress bundles **Source Sans Pro** so new text renders and exports before
  local-font permission is granted.
- The editor requests local fonts through the host platform (browser
  `queryLocalFonts` or Electron local font scan; sibling `./fonts/` folders load
  first for opened documents).
- Browser catalog status distinguishes `unrequested`, `denied`, `unsupported`,
  and `ready`; an unqueried catalog never claims an installed font is missing.
  Desktop scans produce `ready` on success or unknown availability on failure.
- Font bytes load lazily when geometry, preview, or export requires them.

## Finding a face

- Open **Font** on a text layer. The specimen sheet shows the selected words side by side. Switch to the narrow quick picker to see family names in their own typefaces. The view is remembered on this device. Use the style count to see individual faces, or search across family, style and PostScript names. Style filters use the installed names and reported subfamily. They do not infer visual genres.
- In the sheet’s **Font options**, type a sample or scrub its pixel size without editing the artwork. Clear the sample to return to the selected words. Hover or use the arrow keys in search to audition on the canvas with the layer’s warp, tracking and effects. Hold Space during an audition to see the original, then release to resume. Escape or dismissal cancels. A click or Enter applies the loaded face in one undo step.
- Star faces or use the folder on a face to open its collections directly below the row. Create a collection, click a stack to toggle membership or drag a specimen onto a stack to add it. Stacks show the first letter or number of the sample in up to three saved faces. Browse collections in **Font options → Font library**. Escape closes the open controls first. Favorites, collections and the 32 most recently chosen faces live on this device. Filter to Favorites to compare starred faces. Under **Font options**, use **Inspect letters** to see outlines at a common size and baseline. The same menu opens **Glyphs** and **Replace**.
- **Replace** lists exact faces and layer counts. Choose a source and a replacement, then confirm the count to change every matching text layer, including hidden and nested layers, in one undo step.
- **Glyphs** uses the current face. Select a character to see its available OpenType forms. Choose a form to apply it, or choose Default to reset it. Browse encoded glyphs by group, character or Unicode code and insert before the selected character or at End. Each change is immediately undoable.

## Missing Fonts & Export Safety

- Opening and saving a document preserve every font descriptor untouched, even
  when local access is ungranted or a font is missing.
- Unresolved text displays a temporary flat canvas preview. When the original
  font becomes available, rendering restores automatically without dirtying
  history.
- Font-dependent warp controls remain disabled while a saved font is unresolved;
  choosing a different font in Properties permanently updates the node.
- Export blocks when any visible document font in the export target is
  unresolved so temporary fallback previews never become print output.

## Related

- [Text & warping](text.md)
- [Font loading internals](../internals/font-loading.md)
