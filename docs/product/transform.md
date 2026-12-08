---
summary: Defines product behavior for moving, resizing, rotating, drag previews, selection frames, group transforms, and active transform feedback.
read_when:
  - changing move, resize, rotate, drag preview, transform handles, selection frames, or group/multi-selection transforms
  - changing transform modifier keys (Shift, Option) or their live mid-gesture behavior
  - changing snapping targets, thresholds, or snap guides
  - changing flip behavior or where flip is offered
  - debugging transform boxes that jump, resize from the wrong anchor, or diverge from visible artwork
---

# Transform

Transforms move, resize, and rotate selected objects.

## Contract

- Pointer-driven transforms preview during the gesture and commit once.
- Move activation requires three screen pixels from the initial press. A
  selected-object move session may be prewarmed before that threshold, but
  release without qualifying motion is a no-op; once activated, later pointer
  motion remains live even when it returns inside the threshold.
- Escape or pointer cancellation restores the geometry from before a gesture,
  without adding an Undo step. Releasing the pointer commits normally.
- Geometry transforms preserve document hierarchy. Moving a node into, within,
  or beyond a Frame changes only its geometry; Frame membership and clipping
  remain stable through preview, commit, Undo, and Redo.
- Frame clipping follows transient geometry during the held gesture: pixels are
  hidden or revealed immediately as they cross the Frame boundary.
- Selection frames stay aligned with visible artwork.
- Corner handles resize.
- Dragging a corner past its opposite corner flips the crossed axis and keeps
  resizing from the same fixed anchor.
- Rotation starts from the corner perimeter.
- Rotated resize anchors to the opposite corner.
- Multi-selection and group transforms follow the same model as single objects.
- Resizing a selected group, imported SVG, or other container treats the
  selected container as the interactive object. Nested descendants stay
  editable, but they are not individually transformed on every pointer tick.
- Rotating a selected group, imported SVG, or other container follows the same
  preview-and-commit contract as resize. The selected root rotates as one live
  object during the gesture; nested descendants receive durable transform
  updates only when the gesture commits.
- Artboards can resize but do not rotate.
- Raster resize keeps its transformed preview after input ends until one
  asynchronous backing-plane resample publishes at integer dimensions.
- Holding Shift while dragging a Raster resize handle preserves its aspect
  ratio for that gesture, including when the Image dimensions lock is off.

## Modifier Keys

Modifiers are read live: pressing or releasing one mid-gesture updates the
preview immediately, and the state at release is what commits.

| Gesture | Key | Effect |
|---|---|---|
| Resize | Shift | Preserve aspect ratio (box resizes; scale resizes are always proportional). |
| Resize | Option | Resize from the center instead of the opposite handle. |
| Rotate | Shift | Snap a single object to absolute 15° angles; a multi-selection rotates in 15° steps. |
| Move | Shift | Lock to horizontal or vertical, whichever the drag follows more, regardless of the object's rotation. The axis is picked after a few pixels of movement and only switches on a clear turn (past about 55°). |
| Move | Option at press | Duplicate, then move the copy. |
| Move, box resize | Command | Turn snapping off while held. |

## Snapping

- Moving a selection snaps its left, center, or right edge (and top, middle,
  or bottom) to the same lines of artboards and top-level objects, including
  the artboard that contains it. Objects in the moving selection, and groups
  that contain it, are never targets.
- Dragging a resize handle of an unrotated shape, image, or artboard snaps that
  handle to the same lines along the axes it controls. Scale resizes (text,
  multi-selection) and rotated objects do not snap.
- Snapping engages within 6 screen pixels at any zoom.
- While snapped, a faint 1px line in the selection color marks every aligned
  line, spanning the moving object and the target. Guides clear on release or
  cancel.
- A Shift axis lock never snaps, so the move stays exactly on its axis.
- Shift+Command+; or View › Snap (desktop) toggles snapping for the session.

## Flip

- Flip Horizontal (Shift+H) and Flip Vertical (Shift+V) mirror the selection
  across its center. A single object flips in place; a multi-selection also
  swaps positions. Groups flip their contents as one.
- Flip is non-destructive: each object gains a negative scale on the flipped
  axis and its rotation is negated, so flipping twice restores it exactly.
  Image pixels are not rewritten.
- Artboards do not flip. With nothing flippable selected, Shift+H and Shift+V
  fall through to the Hand and Pointer tools.
- Flipped objects keep transforming naturally: on-screen handles resize toward
  the dragged side, and brush or eraser strokes on a flipped image land under
  the cursor.
- Flip is available from the keyboard, the canvas and Layers context menus,
  and Object › Flip Horizontal / Flip Vertical in the desktop menu bar.

## Feedback

- Live transform chrome remains visible during active gestures.
- Handles stay screen-sized.
- Active transform cursors take precedence only over transform-specific
  affordances.
- Path-edit or shape-edit modes may replace normal transform chrome with editing
  affordances.

## Performance

Active transforms use a preview surface first and update durable document nodes
at the gesture boundary. Complex selections and deeply nested groups must not
fan out through every descendant during pointer movement.
