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
