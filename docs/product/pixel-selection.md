---
summary: Defines PunchPress Pixel Selection behavior: Selection Planes, the Marquee and Lasso tools, the selection options, combine modes, Select menu shortcuts, history, and marching ants.
read_when:
  - changing a pixel selection tool, Select command, or how a selection combines, moves, or undoes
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

## Lasso

- **L** picks the Lasso. **Shift+L** cycles Lasso, Polygonal Lasso, and
  Magnetic Lasso. The tool rail offers all three.
- Mode modifiers at the first press and dragging inside a selection work as
  with the Marquee.
- **Lasso**: drag freehand; releasing closes the outline back to its start.
  Holding **Option** when the button comes up keeps the outline open: click
  for straight segments, drag for freehand ones, and release **Option** to
  close.
- **Polygonal Lasso**: each click adds a corner. **Shift** snaps the next
  segment to 45° steps. **Backspace** removes the last corner. Double-click,
  **Return**, or a click on the first corner closes the outline. **Esc**
  cancels it. **Space** pans between clicks.
- **Magnetic Lasso**: click once, then move along an edge. The outline
  follows the strongest edges of the plane's visible Rasters and adds
  fastening points as it goes. Clicking adds one by hand, **Backspace**
  removes the last, and **Option** draws straight segments (or freehand
  while dragging). Double-click or **Return** closes along edges;
  **Option**-double-click closes with a straight segment. Width (search
  radius, default 10 px), Contrast (default 10%), and Frequency (default 57)
  tune it. Vector and text layers are not edges.

## Selection Options

While a selection tool is active, the properties panel shows its options:
New, Add, Subtract, or Intersect as the default mode, Feather (applied when
a selection commits), Anti-alias, and the tool's own variant and settings.

## Select Commands

| Shortcut | Command |
| --- | --- |
| ⌘A | Select All on the plane |
| ⌘D | Deselect |
| ⌘⇧D | Reselect the last deselected selection |
| ⌘⇧I | Inverse |

These keys act only while a selection tool is active or a selection exists,
so ⌘A elsewhere keeps its default. Layer duplicate stays on ⌘J.

## History

Each selection change is one undo step. Selection steps never mark the
document unsaved, and the selection itself is never saved.

## Marching Ants

The selection outline follows the 50% coverage boundary along pixel edges,
drawn as a 1 px black-and-white animated dash at every zoom.

## Not Yet

Magic Wand, Quick Selection, Color Range, Modify and Transform
Selection, Quick Mask, deleting or filling selected pixels, copy, saved
selections, and AI edits on a selection.

## Related

- [Image editing](image-editing.md)
- [Selection](selection.md)
