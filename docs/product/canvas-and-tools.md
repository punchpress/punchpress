---
summary: Defines the infinite canvas (zoom, pan, pixel grid), tool model (Pointer, Hand, direct edit), selection targeting, transforms/snapping/flip, clipboard, and undo/redo history.
read_when:
  - changing viewport zoom/pan, tool switching, canvas hit testing, selection, move/resize/rotate, snapping, flip, clipboard, or undo/redo history
  - debugging selection frames, snapping guides, modifier keys, paste offsets, or undo step boundaries
---

# Canvas, Tools, Selection & Transforms

## Infinite Canvas & Navigation

- **Zoom (`1%`–`12,800%`):** Numerically honest (`100%` = 1 canvas unit per
  device pixel). Browser page zoom is suppressed; trackpad pinch zooms around
  the pointer (momentum tail stays zoom, never pan); two-finger scroll and
  `Cmd/Ctrl+Option` wheel pan. Equal opposite pinch deltas restore the zoom
  unless a limit intervenes. Use `=` and `-` for fixed zoom stops.
- **Navigator:** The bottom-right map has a fixed size and an opaque background.
  It shows visible artwork as a Miniature or as Pixel art. The viewport outline
  moves smoothly in both styles and stays inside the rounded corners. Drag it to pan from the grab point or click
  elsewhere on the map to recenter. The map keeps its scale during navigation.
  **Hide Navigator** and **Show Navigator** in command search remember the
  preference locally.
- **Fit:** Fit all, selection and active Frame use the space between panels,
  title bar and dock. Explicit fits animate until interrupted by input.
  Reduced motion makes them instant. The active layer determines the Frame.
  Use command search or [keyboard shortcuts](../reference/keyboard-shortcuts.md#navigation).
- **Pan (`H`, hold `Space` or middle-drag):** Moves viewport without dirtying document or
  history; works over transform chrome at consistent speed across zoom. Active
  panning takes precedence over every other cursor.
- **Pixel grid:** Appears on active finite Frames/Rasters once both pixel axes
  exceed 5 logical screen pixels (>500% on untransformed Frame); device-pixel
  thin, non-exporting, never shown on the infinite workspace.
- **Placement:** Intrinsic-size imports enter at natural dimensions; click
  primitives use whole-number starter sizes; drag primitives use exact drag
  size. First substantial object on an empty canvas may fit into view; later
  additions preserve the user's camera.

## Tools & Selection

- **Active layer vs. selection:** Every non-empty document keeps one persistent
  `activeLayerId` highlighted in Layers even when canvas selection is cleared.
  Deleting the active layer moves focus to the nearest sibling, then parent
  Frame.
- **Pointer tool (`V`):** Selects topmost visible artwork under the pointer
  (filled by fill, stroked open paths by stroke, bounding box only as fallback
  when no artwork is hit; hidden/clipped content never wins). Double-clicking
  editable path/vector artwork enters Node tool; double-clicking a selected
  group drills in.
- **Pressing inside a selection:** Pressing anywhere inside existing selection
  bounds and dragging moves the whole selection; releasing without moving acts
  as a click on visible artwork under the pointer; `Shift`-click toggles
  membership; `Shift`-drag moves. Even on a narrow or zoomed-out selection,
  the center stays available for dragging when resize handles overlap.

## Transforms, Snapping & Flip

- Move activates after 3 screen pixels (release below threshold is a no-op).
  All pointer gestures preview live and commit once on release; `Esc`/cancel
  restores pre-gesture geometry with no undo step. Canceling a move or duplicate
  drag restores the exact selected layers, including children of different groups.
  Losing window focus during a move, resize or rotation cancels the gesture.
- Corner handles resize (crossing opposite corner flips axis from fixed anchor);
  corner perimeter rotates; artboards resize but do not rotate. Containers
  preview as one root surface and commit descendants once.
- **Live modifier keys** (read continuously mid-gesture):

| Gesture          | Key                         | Effect                                                              |
| ---------------- | --------------------------- | ------------------------------------------------------------------- |
| Resize           | `Shift` / `Option`          | Preserve aspect ratio / resize from center                          |
| Rotate           | `Shift`                     | Snap single object to absolute 15° (multi-selection in 15° steps)   |
| Move             | `Shift` / `Option` at press | Lock horizontal/vertical axis (disables snap) / duplicate then move |
| Move, box resize | `Cmd`                       | Temporarily disable snapping                                        |

- **Snapping (`Shift+Cmd+;`):** Engages within 6 screen pixels to artboard and
  top-level object edges/centers (excluding moving selection and ancestor
  groups); draws 1 px selection-colored guides cleared on release/cancel.
- **Flip (`Shift+H` / `Shift+V`):** Non-destructive mirror via negative scale
  and negated rotation across selection center (does not rewrite image pixels;
  artboards do not flip; falls through to Hand/Pointer when nothing flippable is
  selected).

## Clipboard & History

- **Clipboard:** PunchPress-owned editable payloads beat generic formats,
  generate fresh node ids on every paste, and step offsets on repeated
  same-document paste (falling back to visible canvas when offscreen). External
  PNG/JPEG files import as image nodes; plain text creates a text node; text
  inputs keep normal text copy/paste.
- **History (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`):** One logical user action or
  committed gesture = one undo step (first Brush stroke + materialization, Crop
  commit, Raster resize + resample, etc.). Canceled or no-op edits add no step.
  History never tracks viewport, hover, previews, dialogs, or comments.

## Related

- [Transform interaction model](../decisions/transform-interaction-model.md)
- [Geometry, coordinates & cursors](../reference/geometry-and-coordinates.md)
- [Keyboard shortcuts & commands](../reference/keyboard-shortcuts.md)
