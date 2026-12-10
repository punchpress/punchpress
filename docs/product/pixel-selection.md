---
summary: Defines PunchPress Pixel Selection behavior: Selection Planes, the Rectangular and Elliptical Marquee, combine modes, Select menu, selection-aware pixel commands, saved selections, Generative Fill, history, and marching ants.
read_when:
  - changing a pixel selection tool, Select command, or how a selection combines, moves, or undoes
  - deciding which Frame or Raster a pixel selection applies to
  - changing Delete, Fill, copy, Layer via Copy, Crop, saved selections, or Generative Fill on a selection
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
so ⌘A elsewhere keeps its default.

The Select menu (desktop menu bar and command palette) also lists Color
Range, Select Subject, Modify (Feather ⇧F6, Expand, Contract, Smooth, Border),
Transform Selection, Quick Mask, Save Selection, and Load Selection. Items
dim when they cannot run.

## Pixel Commands

These act on the active layer when it is a visible, unlocked Raster on the
selection's plane. Coverage weights every edit, so soft edges stay soft.

| Shortcut | Command |
| --- | --- |
| Delete / Backspace | Clear the selected pixels |
| ⌥⌫ | Fill with the brush color |
| ⌘⌫ | Fill with white (background) |
| ⇧⌫ or ⇧F5 | Edit > Fill: Foreground, Background, Color, Black, 50% Gray, or White, with Opacity and Preserve Transparency |
| ⌘C / ⌘X | Copy or cut the selected pixels |
| ⌘V | Paste them as a new Raster above the active layer |
| ⌘J / ⌘⇧J | Layer via Copy / Layer via Cut |

- With a selection showing and a non-Raster active layer, Delete does
  nothing. It never deletes the layer.
- Pasting onto the plane the pixels came from puts them back in place;
  pasting onto another Frame centers them there.
- Layer via Copy and Cut put the new Raster in place directly above the
  source and deselect. Without a selection, ⌘J duplicates the layer.
- A fill that reaches past a Frame child's content grows the child, like a
  brush stroke.
- **Image > Crop** trims the plane to the selection's bounds and deselects. A
  Frame shrinks around its children without moving them; a standalone
  Raster crops its pixels.

Each command is one undo step, and undo brings back a selection the command
dropped.

## Saved Selections

**Select > Save Selection** stores the selection on its plane (Frame or
Raster) as a channel named Alpha 1, Alpha 2, and so on. Saving is a document
edit, so it marks the document unsaved and travels in the `.punch` file.
**Load Selection** picks a channel, can invert it, and combines it as a New
selection or by Add, Subtract, or Intersect. A channel can be deleted from the
same dialog.

## Contextual Task Bar

A small bar floats under the selection: Select Subject, Generative Fill,
Invert, Feather, and Deselect. Each button appears only when it can run, and
the bar hides while a gesture is in progress.

## Generative Fill

When the app provides an AI edit service, Generative Fill opens a prompt in
the task bar. Generate sends the plane's visible Rasters and the selection
mask to the service. The result lands as a new Raster above the active layer,
named after the prompt and masked by the selection's coverage. Cancel stops
the request. A result that arrives after the selection changed is dropped
with a notice. Without a service the button is hidden.

## History

Each selection change is one undo step. Selection steps never mark the
document unsaved, and the live selection is never saved; saved selections
are (see above).

## Marching Ants

The selection outline follows the 50% coverage boundary along pixel edges,
drawn as a 1 px black-and-white animated dash at every zoom.

## Not Yet

Lasso, Magic Wand, Quick Selection, Color Range, Select Subject, Modify and
Transform Selection, and Quick Mask commands (their menu items stay dimmed).
Copied pixels stay inside PunchPress; other apps do not receive a PNG. Crop
does not move saved selections, which keep their place from the plane's
top-left corner.

## Related

- [Image editing](image-editing.md)
- [Selection](selection.md)
