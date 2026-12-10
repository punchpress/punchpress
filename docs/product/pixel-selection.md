---
summary: Defines PunchPress Pixel Selection behavior: Selection Planes, the Rectangular and Elliptical Marquee, combine modes, Select menu shortcuts, Modify, Transform Selection, Quick Mask, painting inside a selection, history, and marching ants.
read_when:
  - changing a pixel selection tool, Select command, or how a selection combines, moves, or undoes
  - changing how Brush or Eraser behave under a selection or in Quick Mask
  - deciding which Frame or Raster a pixel selection applies to
  - debugging marching ants that sit in the wrong place or a selection that dirties the document
---

# Pixel Selection

A Pixel Selection is Photoshop's selection: an 8-bit coverage mask that later
pixel commands act on. PunchPress already calls layer picking "selection", so
this page always says Pixel Selection.

## Selection Plane

Every Pixel Selection lives on one plane, measured at 1 pixel per unit:

- the Frame that holds the active layer, in Frame-local units;
- otherwise the active standalone Raster's own pixels.

With no active layer, a gesture uses the topmost visible Frame under the
pointer. Making a layer on another plane active hides the selection without
deleting it; a new selection gesture there replaces it. Deleting the plane's
Frame or Raster drops its selection. Opening or creating a document clears it.

## Marquee

- **M** picks the Marquee. **Shift+M** switches between Rectangular and
  Elliptical. The tool rail offers both.
- Drag to select. Edges land on whole plane pixels. Anti-aliasing is on by
  default; feather softens the edge when the selection commits.
- Modifiers held at pointer-down pick the mode: **Shift** adds, **Option**
  subtracts, **Shift+Option** intersects. Otherwise the tool's mode applies
  (replace by default).
- During the drag, **Shift** constrains to a square or circle, **Option**
  draws from the center, and holding **Space** moves the marquee instead of
  panning. A modifier that picked the mode constrains or centers only after
  it is released and pressed again.
- Click without dragging, in replace mode, deselects.
- Dragging from inside the selection, in replace mode, moves the selection
  outline (not pixels). Arrow keys nudge it 1 pixel, **Shift** 10 pixels.
- **Esc** cancels a drag in progress.

## Select Commands

| Shortcut | Command |
| --- | --- |
| ⌘A | Select All on the plane |
| ⌘D | Deselect |
| ⌘⇧D | Reselect the last deselected selection |
| ⌘⇧I | Inverse |

These keys act only while a selection tool is active or a selection exists,
so ⌘A elsewhere keeps its default. Layer duplicate stays on ⌘J.

## Modify

Select > Modify commands open a dialog that asks for one value in plane
pixels; **Enter** applies, **Esc** cancels, and each dialog reopens with the
value it last applied. Each command is one undo step.

| Command | Value | Result |
| --- | --- | --- |
| Feather (⇧F6) | radius, 0.1 to 1000 | softens the edge |
| Expand | 1 to 500 | grows the edge with rounded corners |
| Contract | 1 to 500 | shrinks the edge; an edge on the plane border stays put |
| Smooth | sample radius, 1 to 500 | rounds corners and drops specks |
| Border | width, 1 to 200 | selects a soft band centered on the edge |

All Modify commands, Transform Selection, and Quick Mask are also in the
command palette (⌘K) under Select.

## Transform Selection

Select > Transform Selection puts a box with eight handles around the
selection. While it is open, every press on the canvas drives the box:

- drag inside to move;
- drag a handle to scale, **Shift** keeping the aspect ratio and
  **Option** scaling from the center;
- drag outside the box to rotate, **Shift** snapping to 15°.

The marching ants follow the box live. **Enter** or the check button
commits as one undo step; **Esc** or the cross button cancels. Committing
resamples the selection bilinearly, so scaled edges soften by about a pixel.

## Quick Mask

**Q** turns Quick Mask on and off, with or without a selection. The
selection shows as a 50% red tint over unselected pixels and the marching
ants hide. Brush and Eraser then paint the mask instead of any layer:

- Brush color sets coverage: black unselects, white selects, gray
  partially selects; opacity and flow apply.
- Eraser paints white, so it selects.

Each stroke is one undo step, and entering and leaving Quick Mask are steps
too. Other tools keep Quick Mask on. Opening a document turns it off.

## Painting Inside a Selection

With a selection on the plane and Quick Mask off, Brush and Eraser change
only selected pixels, partially where the selection is feathered. A stroke
may start outside the selection; it still paints where it crosses in. With
no selection they paint everywhere.

## History

Each selection change is one undo step. Selection steps never mark the
document unsaved, and the selection itself is never saved.

## Marching Ants

The selection outline follows the 50% coverage boundary along pixel edges,
drawn as a 1 px black-and-white animated dash at every zoom.

## Not Yet

Lasso, Magic Wand, Quick Selection, Color Range, deleting or filling
selected pixels, copy, saved selections, AI edits on a selection, the
"Apply effect at canvas bounds" checkbox in the Contract dialog, Quick Mask
Options, and rotate cursors on the Transform Selection box.

## Related

- [Image editing](image-editing.md)
- [Selection](selection.md)
