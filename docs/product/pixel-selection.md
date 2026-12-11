---
summary: Defines PunchPress Pixel Selection behavior: Selection Planes, the Marquee, Lasso, Magic Wand, and Quick Selection tools, Color Range, Select Subject, combine modes, the Select menu, Modify, Transform Selection, Quick Mask, painting inside a selection, selection-aware pixel commands, saved selections, Generative Fill, history, and marching ants.
read_when:
  - changing a pixel selection tool, Select command, or how a selection combines, moves, or undoes
  - changing how Brush or Eraser behave under a selection or in Quick Mask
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
deleting it, along with its ants, Quick Mask tint, and any open Transform
Selection; a new selection gesture there replaces it. Resizing the plane
hides its selection (and disables Reselect) until Undo restores the size.
Deleting the plane's Frame or Raster drops its selection. Opening or creating
a document clears it.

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
New, Add, Subtract, or Intersect as the default mode (Quick Selection offers
its own New, Add, and Subtract), Feather (applied when
a selection commits), Anti-alias, and the tool's own variant and settings.
## Sampling Pixels

The Magic Wand, Quick Selection, Color Range, and Select Subject read the
plane's pixels: the active Raster alone, or, with **Sample All Layers** (or
when the active layer is not a visible Raster), every visible Raster on the
plane in layer order with its opacity. Hidden, vector, and text layers are
not sampled; a layer whose pixels fail to load is skipped. With no pixels to
read, these tools do nothing. A result that arrives after the plane or the
selection changed is dropped.

## Magic Wand

- **W** picks Quick Selection; **Shift+W** switches between it and the Magic
  Wand. The tool rail shows both in one family.
- Click to select pixels whose red, green, blue, and alpha each differ from
  the clicked pixel by at most **Tolerance** (0 to 255, default 32).
- **Contiguous** (on by default) keeps only pixels connected to the clicked
  one; off, every matching pixel on the plane joins.
- **Anti-alias** (on by default) softens the one-pixel band on each side of
  the edge without moving the outline.
- Shift, Option, and Shift+Option add, subtract, and intersect as with the
  Marquee. Dragging from inside the selection moves its outline.

## Quick Selection

- Paint over an area and the selection grows out to its edges, previewed
  live while dragging. Each stroke is one undo step.
- After the first stroke the tool switches to add, so later strokes extend
  the selection. **Option** subtracts.
- **[** and **]** resize the brush; the canvas shows it as a circle.
- The Mode field picks New, Add, or Subtract for the next stroke.

## Color Range

Select > Color Range (or the command palette) opens a dialog beside the
canvas. While it is open every canvas click samples exactly once, whatever
tool is active or layer is under the pointer. Click the canvas to sample a
color; **Shift**-click or the Add
dropper adds colors, **Option**-click or Subtract removes them. **Fuzziness**
(0 to 200, default 40) keeps colors within half of it fully selected and
fades to unselected at it, so near colors come out partly selected. The
dialog previews the selection in grayscale; **Invert** flips it. OK needs at
least one sampled color and makes one undo step; Cancel changes nothing.
Like Photoshop's modal dialog, it holds the keyboard: **Enter** is OK,
**Esc** is Cancel, **Space** pans, and other shortcuts do nothing. Canvas
clicks sample even with the Hand tool.

## Select Subject

Select > Subject (or the command palette) selects the main subject. When the
app provides a subject service it decides; otherwise PunchPress selects what
a plain background surrounds, flooding from the plane's edges at tolerance
32 and inverting. If the document or selection changes before the result
arrives, the result is dropped.

## Select Commands

| Shortcut | Command |
| --- | --- |
| ⌘A | Select All on the plane |
| ⌘D | Deselect |
| ⌘⇧D | Reselect the last deselected selection |
| ⌘⇧I | Inverse |

⌘A selects all from any tool whenever the active layer is on a plane, as in
Photoshop; with no plane it keeps its default, and in a text field it
selects the field's text. The other keys act while a selection tool is
active or the command has a selection to act on.

The Select menu (desktop menu bar and command palette) also lists Color
Range, Select Subject, Modify (Feather ⇧F6, Expand, Contract, Smooth, Border),
Transform Selection, Quick Mask, Save Selection, and Load Selection; Edit
lists Fill and Image lists Crop. Items dim when they cannot run, and all of
them dim while Crop, Color Range, or Transform Selection is open.

A change that would leave the selection exactly as it is (an empty marquee
with nothing selected, the same rectangle again) adds no undo step and keeps
Redo.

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
- While a Polygonal or Magnetic Lasso path is open, Backspace and Delete
  remove its last corner instead.
- Pasting onto the plane the pixels came from puts them back in place;
  pasting onto another Frame centers them there.
- Layer via Copy and Cut put the new Raster in place directly above the
  source and deselect. Without a selection, ⌘J duplicates the layer and ⌘⇧J
  does nothing.
- Cut clears the pixels only after the clipboard accepts them. Delete and
  Cut leave pixels hidden by a Raster's crop alone.
- Each pasted or duplicated Raster gets its own pixels in the saved file.
- A fill that reaches past a Frame child's content grows the child, like a
  brush stroke.
- **Image > Crop** trims the plane to the selection's bounds and deselects. A
  Frame shrinks around its children without moving them; a standalone
  Raster crops its pixels. Reselect afterwards brings the selection back at
  its place in the cropped plane.

Each command is one undo step, and undo brings back a selection the command
dropped.

## Saved Selections

**Select > Save Selection** stores the selection on its plane (Frame or
Raster) as a channel named Alpha 1, Alpha 2, and so on. Saving is a document
edit, so it marks the document unsaved and travels with the saved SVG or workspace folder.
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

The marching ants follow the box live. Arrow keys nudge the box 1 pixel,
**Shift** 10. **Enter** or the check button commits as one undo step; **Esc**
or the cross button cancels. Other selection and layer shortcuts wait until
then; Undo drops the transform. Committing resamples the selection
bilinearly, so scaled edges soften by about a pixel.

## Quick Mask

**Q** turns Quick Mask on and off, with or without a selection. The
selection shows as a 50% red tint over unselected pixels and the marching
ants hide. Brush and Eraser then paint the mask instead of any layer:

- Brush color sets coverage: black unselects, white selects, gray
  partially selects; opacity and flow apply.
- Eraser paints white, so it selects.

Each stroke is one undo step; **Esc** cancels a stroke in progress, and
pressing **Q** mid-stroke drops it. Entering and leaving Quick Mask are steps
too. Other tools keep Quick Mask on. Opening a document turns it off.

While Quick Mask is on, pixel commands (Delete, Fill, Cut, Layer via Copy and
Cut, Crop, Transform Selection, Generative Fill) do nothing, and Delete never
deletes the layer. Leave Quick Mask to apply them to the selection.

## Painting Inside a Selection

With a selection on the plane and Quick Mask off, Brush and Eraser change
only selected pixels, partially where the selection is feathered. A stroke
may start outside the selection; it still paints where it crosses in. With
no selection they paint everywhere.

## History

Each selection change is one undo step. Selection steps never mark the
document unsaved, and the live selection is never saved; saved selections
are (see above).

## Marching Ants

The selection outline follows the 50% coverage boundary along pixel edges,
drawn as a 1 px black-and-white animated dash at every zoom.

## Not Yet

The "Apply effect at canvas bounds" checkbox in the Contract dialog, Quick
Mask Options, and rotate cursors on the Transform Selection box. Copied pixels
stay inside PunchPress; other apps do not receive a PNG. Crop does not move
saved selections, which keep their place from the plane's top-left corner.

## Related

- [Image editing](image-editing.md)
- [Selection](selection.md)
