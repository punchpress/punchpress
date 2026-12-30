---
name: project-goals
description: "Use to plan a PunchPress change, set measurable success criteria or judge readiness for editor, file, render, desktop or embed work."
---

# Define a successful handoff

The designer can keep editing the intended artwork, reopen it without loss
and deliver the chosen print. Name the affected user, action and next use.
Record what happens today on a small fixture, the intended difference and
one regression that would block shipping. Pick the relevant checks below.

- **[Interaction](../../../docs/product/canvas-and-tools.md).** Count history steps and inspect the next action. A changed
  move takes one Undo. A canceled drag restores the exact selection and
  active layer, adds no step and preserves Redo. Reorder overlapping unlocked
  shapes and check that the topmost painted shape wins the next click.
  In a [room](../../../docs/product/collaboration.md), block changes that let local
  Undo or Redo overwrite a teammate’s later edit to the same property.
- **Editable file.** Reopen native bytes in a fresh Editor. Reused frames,
  changed artwork, committed pixels, cover and comments must describe one
  save checkpoint. Only a successful write marks that checkpoint saved for
  its editor. Later edits stay dirty and reach the next save. A correct
  thumbnail can hide a stale file. [Document and export](../../../docs/internals/document-and-export.md)
- **Design delivery.** Desktop Send To a Design destination keeps the whole
  editable canvas. Include native-size renders and retain valid print outputs
  only for selected top-level frames. Strip stale outputs from the copy.
  Cancel if artwork changes during rendering. Leave the working file and
  saved state alone. [Desktop Send To](../../../docs/internals/document-and-export.md#desktop-send-to)
- **Canvas.** Zoom out until cached artboards appear. Check thin lines,
  shadows and picking against the same artwork rendered live.
- **Print.** Compare the chosen bounds, transparency, masks, effects and
  paint order in [Chromium output](../../../docs/reference/svg-export.md). Hidden artwork and
  gesture overlays stay out. Preserve unresolved [font descriptors](../../../docs/product/fonts.md)
  on editable save. Block production export for unresolved visible text in
  the target. An unrelated frame can still export. Never print a fallback.
  The font contract leaves hidden text inside the target unspecified.
- **Desktop agents.** [Open a file](../../../docs/product/documents-and-workspace.md),
  switch tabs and check that the agent stays with its file. Closing it
  must cause an error on the next edit. A fresh agent follows the active
  document and has no target on Home. Check that opening an existing tab
  shares the same edits.
- **Host.** Switch Studio tabs and back. Check the active command target
  and toolbar each time. With [two embeds](../../../docs/reference/embedding.md), only the
  focused editor handles the shortcut. Typing in host inputs stays local.
  A single edit in the wrong document blocks release.

For speed work, compare the same fixture, zoom, device scale, host and
[benchmark](../../../docs/operations/performance.md) before and after. Report observed
timing separately from [Raster stroke targets](../../../docs/product/performance.md).
Measure first feedback, lag and release independently. The next stroke must
start without waiting for encoding. Faster frames cannot excuse missing ink.
Label new thresholds as proposals.
