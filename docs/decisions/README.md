---
summary: Lists the choices in PunchPress that look odd but are deliberate, with the reason, and links the longer decision docs.
read_when:
  - about to fix, replace, or re-audit something that looks wrong, outdated, or missing
  - checking why an interaction, rendering, vector, cursor, ownership, or verification boundary exists
  - adding or retiring an architecture decision
---

# Decisions

## Looks odd, is deliberate

- **Old `.punch` files don't open.** The format, its migrations, and its fixtures
  were retired on 2026-12-11. The last commit that can read one is the parent of
  `3db74f3d`. It was a ZIP with `document.json`, `comments.json`, and pixels
  under `assets/`.
- **We stay on opentype.js and Paper.js though both are barely maintained**
  (reviewed 2026-06). Both carry a lot, and replacing either is a large job with
  no problem forcing it yet.
- **Inside and outside strokes show a faint seam at the shape edge.** They are
  masked SVG strokes. Offsetting outlines has no seam but took seconds per line
  of text (measured 2026-10, numbers in [Appearance stack](appearance-stack.md)).
- **Our updater code doesn't check signatures, because macOS updates do it
  themselves.** electron-updater hands the download to Electron's native updater,
  which checks its signature against the running app (reviewed 2026-06).
- **Command-line rendering uses headless Chromium, not Electron.** Offscreen
  Electron would need a display server on Linux.
- **Chromium is the only renderer we promise.** SVG opened in Firefox or another
  tool is best effort.
- **When a pixel tool, shortcut, or mask overlay has no obvious design, we copy
  Photoshop.** Quick Mask is 50% red for that reason.
- **Reviewed in 2026-06 and left alone:** canvas pointer listeners that look
  leaked remove themselves on pointer up or cancel. A font catalog load that
  fails resets itself for a retry. Pasted clipboard JSON has no size limit,
  because it is a local app and the paste is the user's own.

## Longer decisions

| Area               | Decision                                                              |
| ------------------ | --------------------------------------------------------------------- |
| Verification       | [Editor verification](editor-verification.md)                         |
| Canvas interaction | [Canvas cursor behavior](canvas-cursor-behavior.md)                   |
| Canvas interaction | [Transform interaction model](transform-interaction-model.md)         |
| Canvas interaction | [Interaction ownership boundary](interaction-ownership-boundary.md)   |
| Rendering          | [Node render contract](node-render-contract.md)                       |
| Rendering          | [Interaction render hot path](interaction-render-hot-path.md)         |
| Raster editing     | [Resident Canvas2D Raster surface](raster-resident-canvas-surface.md) |
| Vector rendering   | [Vector render surface pipeline](vector-render-surface-pipeline.md)   |
| Appearance         | [Appearance stack](appearance-stack.md)                               |
