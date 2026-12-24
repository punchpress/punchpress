---
summary: Defines raster image nodes, hosted image tools (Vectorize, Remove background, Analyze, Inspector), external asset search/import, Brush/Eraser/Crop editing, and Pixel Selection (Marquee, Lasso, Magic Wand, Quick Selection, Color Range, Select Subject, Quick Mask, Generative Fill).
read_when:
  - changing image nodes, image tools, OS image drop, asset search, Brush, Eraser, Crop, or raster resize
  - changing pixel selection tools, Select/Modify/Pixel commands, saved selections, Transform Selection, Quick Mask, or Generative Fill
---

# Images, Raster Editing & Pixel Selection

## Image Nodes & Assets

- **Import & assets:** PNG/JPG OS drops, clipboard pastes, and Command Menu
  Assets search (`Cmd/Ctrl+K` → Assets; server-side provider preferring SVG →
  PNG → JPG with infinite scroll and stale-query guards) create image nodes at
  orientation-corrected natural pixel dimensions (never viewport-scaled copies).
  Dropping/importing onto an artboard parents the image to it (scaling larger
  images to fit while keeping natural pixel size).
- **Layer copies** keep the last committed pixels, including Brush and Eraser
  edits inside groups and Frames. Duplicate, Alt-drag and Copy/Paste produce
  independently editable layers. Copy captures the image when you copy it.
- **Bounds & resize:** Image nodes keep bitmap source (shared asset record
  until edited; finite limit 16,384 px/side and 100 MP). Width/Height are linked
  by default; resize previews live then resamples destructively once to integer
  pixels on commit (Undo is the exact recovery path; `Resizing…` appears only
  after ~150 ms; `Shift` handle drag preserves aspect ratio even when unlocked).
- **Sampling & pixel grid** — At low zoom, fine strokes fade with their size
  and stay in place when you release. Hidden pixels outside a crop do not
  tint its edges. Sampling switches from smooth to pixel-preserving at 2
  logical screen pixels per source pixel. The pixel grid appears above 5.

## Vectorize image

In [enabled builds](../internals/raster-runtime.md#hosted-image-tools), select
an unlocked, visible raster and choose **Vectorize** under Image. Auto chooses
the trace from the artwork. Flat limits the palette. Ink uses a threshold.
In Auto, **Finish** controls how PunchPress draws recovered shading. Each new
trace dialog starts in **Print**. Flat artwork may look the same in every finish.

| Finish      | How it handles shading                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Print       | Chooses solid fills, shadows, bands or dots for each area. Check ink count and the smallest dots at your intended print size.                |
| Preserve    | Keeps smooth gradients the editor can represent. A notice appears if the image needs a 16-color trace instead.                               |
| Illustrated | Uses shaped highlights and shadows.                                                                                                          |
| Solid       | Uses one representative color per shaded area.                                                                                               |
| Halftone    | Uses variable-size dots. Set spacing to Auto or 2–64 input pixels and angle to 0–90° (default 45°). Drag spacing fully left to restore Auto. |

Changing finish keeps your Halftone settings until you close the dialog.
On desktop, choose **Trace image** again after changing a setting.

Choose Original, Split or Vector and zoom in to check the edges. Drag the split
handle or pan the enlarged preview. Edit inks once the trace is ready. Changing
trace settings clears ink edits.

Cancel discards the preview. Apply selects an editable group in the same
position and hides the source. One Undo restores it. In Selection colors,
use **Show more** to reach inks beyond the first twelve.

## Remove background, Analyze & Inspector

These sit beside Vectorize under Image and share its key, saved in
**Settings → Image tools**. Remove background shows
only in [development builds](../internals/raster-runtime.md#hosted-image-tools)
for now. Images are sent only when you, or an agent you connected, run a tool.

- **Remove background** previews the cutout on a grid, dark or light backdrop
  next to the original. Apply puts it in the same place with the same size and
  rotation and keeps the original below as a hidden layer. One Undo restores
  it. An image that already has transparent areas can't be cut out again.
- **Analyze** lists measurements such as coverage, soft edges and separate
  pieces. On a cutout whose original is still below it, it reports what
  changed instead. The findings describe pixels and don't judge the artwork.
- **Open Inspector** shows the image, or the original and the cutout, in a
  separate window for close checking.

Agents can remove a background or vectorize a placed image. The result takes
the image's place in the same way, outside your undo history.

## Brush (`B`), Eraser (`E`) & Crop

- **Targeting:** Brush locks the active layer at pointer-down: paints writable
  Rasters, materializes active empty layers on first intersection with their
  Frame, or creates a child Raster when a Frame is active. Outside-only gestures
  allocate nothing; hidden/locked/vector/text targets show a disabled cursor and
  no-op. Eraser requires an active writable Raster and never creates/expands.
  Undo and Redo keep the current Brush or Eraser active, including when the
  first stroke creates a layer. Undo returns to the originating Frame and
  Redo activates the restored layer unless you selected another target.
  Esc or switching tools cancels a stroke or brush-size drag. The next
  Shift-click still joins the last completed stroke. Canceling a stroke or
  missing the Pixel Selection leaves the original layer active and preserves Redo.
- **Writable planes:** Frame-owned Rasters paint anywhere inside their Frame.
  Crop confines Brush and Eraser to the cropped area inside the Frame. Expand
  the crop to reveal the untouched pixels or add a new layer to paint beyond
  it. Detaching keeps the writable area. Resizing scales it with the pixels.
- **Options:** Built-in presets (`Hard Round`, `Soft Round`, `Ink`, `Pencil`,
  `Marker`, `Chalk`, `Grain`, `Pixel`) load into independent per-tool working
  copies. `[` / `]` step brush size (overriding layer reorder while raster tool
  is active); `Ctrl+Option`-drag resizes live around drag origin.
- **Crop:** Modal framing on one selected Raster; non-destructive trim/extension
  keeps hidden pixels and adds transparent area without moving/resampling pixels
  (lifts Frame clipping during preview). `Enter`/Done/outside-click commits one
  undo step; `Esc` cancels.

## Pixel Selection

An 8-bit coverage mask living on one plane (owning Frame in Frame-local pixels,
or active standalone Raster pixels; 1 px/unit). Switching planes hides the
selection without deleting it; resizing the plane hides it until Undo.

- **Tools & combine modes** (`Shift` adds, `Option` subtracts, `Shift+Option`
  intersects; drag inside in Replace mode moves outline; arrow nudges 1/10 px):
  - **Marquee (`M`, `Shift+M`):** Rectangular/Elliptical, whole pixels, feather,
    anti-alias (`Shift` 1:1, `Option` center, `Space` move marquee).
  - **Lasso (`L`, `Shift+L`):** Freehand (`Option` keeps open for straight/free
    hybrid), Polygonal (`Shift` 45°, `Backspace` undo corner), Magnetic (snaps
    to visible Raster edges; Width/Contrast/Frequency).
  - **Quick Selection (`W`) & Magic Wand (`Shift+W`):** Sample active Raster or
    Sample All Layers (visible Rasters only). Wand uses Tolerance (0–255,
    default 32), Contiguous, Anti-alias. Quick Selection paints live-growing
    regions (`[`/`]` brush size, `Option` subtracts).
  - **Color Range & Select Subject:** Modal Color Range dialog samples colors
    with Fuzziness (0–200, default 40) and grayscale preview; Select Subject
    uses app service or edge flood fallback.
- **Commands:** `Cmd+A` (Select All on plane), `Cmd+D` (Deselect), `Cmd+Shift+D`
  (Reselect), `Cmd+Shift+I` (Inverse), Modify (`Feather` `Shift+F6`, `Expand`,
  `Contract`, `Smooth`, `Border`), `Transform Selection` (8-handle move/scale/
  rotate, bilinear resample on commit), and `Save`/`Load Selection` (persisted
  as `Alpha N` channels in SVG/folder documents).
- **Pixel commands** (act on visible unlocked active Raster, weighted by
  coverage; one undo step each): `Delete`/`Backspace` clear (no-op on non-Raster
  layers), `Option+Backspace` foreground fill, `Cmd+Backspace` background fill,
  `Shift+Backspace`/`Shift+F5` Fill dialog, `Cmd+C/X/V` copy/cut/paste pixels,
  `Cmd+J`/`Cmd+Shift+J` Layer via Copy/Cut, `Image > Crop` trims plane to
  selection bounds, and **Generative Fill** (in Contextual Task Bar when AI
  service is configured; lands as masked Raster above active layer).
- **Quick Mask (`Q`):** Shows 50% red tint over unselected pixels; Brush paints
  coverage (black unselects, white selects), Eraser selects. Pixel commands are
  disabled while Quick Mask is active.
- **History & ants:** Selection edits are undoable without dirtying the document
  (saved channels do dirty it); marching ants draw at 50% coverage (1 px dash).

## Editing selected pixels

With Pointer (V), drag within the selection to move the pixels and outline.
Option/Alt-drag places a copy on a new layer. Selection tools still move just
the outline. Copy and Cut write transparent PNG and PunchPress placement data
to the system clipboard. Cut only clears pixels after the write succeeds.

Choose Free Transform on the selection bar or in Edit. Drag inside to move,
drag the crosshair to relocate the origin or drag outside to rotate. Shift
snaps rotation to 15°. Corners keep proportions by default. Shift reverses
the link setting. The selection bar offers nine origin points and quarter turns.
Option/Alt scales about the origin. Cmd/Ctrl-drag a corner to distort it or
add Shift and Option/Alt for perspective. Properties lets you choose Scale,
Distort or Perspective without holding keys and enter center X/Y, width,
height and angle. Enter applies one edit, Escape cancels.
Transform Selection still changes only the outline. Lock Alpha prevents
moving or transforming pixels on the source.

## Painting and adjustments

Shift-click joins Brush or Eraser endpoints. Hold Option/Alt and click to
sample a color, or click the pipette for one sample. The color well on the
tool rail offers colors from the active image. Click a swatch for foreground
or Option/Alt-click for background. X swaps
them and D restores black and white. Paint Bucket (G) matches the clicked
color on the active image within Tolerance. Choose All to include
disconnected matches. Selection coverage and Lock Alpha limit the fill.

Image → Adjustments in Properties offers Brightness / Contrast,
Hue / Saturation and Levels. The histogram counts selected, visible source
pixels by luminance. Drag the stops under the histogram or double-click
a value to type it. Toggle the eye to compare with the original. Reset restores
the starting preview. Cancel discards the edit. Apply writes one undo step
with the original alpha intact.

## Related

- [Raster runtime internals](../internals/raster-runtime.md)
- [Raster engine contracts](../reference/raster-engine-contracts.md)
- [Appearance & masks](appearance-and-masks.md)
