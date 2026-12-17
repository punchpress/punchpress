---
summary: Defines standalone path nodes, multi-path vector containers, Pen and Node tool direct editing, topology commands, corner rounding, boolean/compound paths, and SVG import.
read_when:
  - changing path/vector nodes, Pen or Node tools, anchor/handle editing, corner rounding, boolean operations, compound paths, or SVG import
  - debugging vector hit targeting, child path focus, fill rules, compound rendering, or imported SVG fidelity
---

# Vector, Paths & SVG Import

## Path & Vector Nodes

- **Path node:** Primary editable curve object (one or more contours, `evenodd`
  or `nonzero` fill rule, appearance stack, transform). Newly drawn curves stay
  standalone unless they need multi-path container behavior.
- **Vector node:** Container for ordered child paths that act as one canvas
  object (used for compounds, boolean outputs, and multi-path artwork). Dense
  subtrees may render through a cached canvas surface without losing editable
  source geometry. Selecting a vector exposes object-level controls and
  aggregate selection colors; path editing focuses one child path at a time.

## Node Tool & Path Editing

- Enter direct editing via double-click, Node tool (`A`), or clicking editable
  artwork while Node is active (even inside nested groups). No generic `Edit
  Path` toggle button exists. Marquee with no active path session selects
  intersecting editable curves (including nested ones).
- While path editing, another visible topmost path under the pointer wins over
  current-path body interactions; hidden/clipped paths never win targeting.
- **Anchors & handles:** Follow Illustrator conventions (`corner` with 0–2
  independent handles; `smooth` preserving tangent continuity). Click,
  Shift-click, and rectangular marquee select anchors; drag or nudge moves the
  selected set together (no anchor scale/rotate box). Arrow keys move path
  anchors by one canvas unit, or ten with Shift, along the screen axes even
  after rotation or scaling. Editing or deleting a point keeps untouched
  anchors fixed on the canvas. During a drag, `Esc`, pointer cancellation,
  or losing focus discards the gesture without an Undo step. Otherwise `Esc`
  clears inner point/corner selection before exiting direct editing.
- **Topology commands** (act on focused path-edit scope, else selected
  vector-capable objects):
  - `Merge Curves` combines compatible selected curves into one multi-contour
    path using the first curve's style (confirms when styles differ, suggesting
    Group).
  - `Separate Curves` splits a multi-contour path into standalone paths with the
    merged style (Undo restores originals).
  - `Join Curves` connects eligible open endpoints on the same contour (closing
    it) or across contours; coincident endpoints merge into one anchor (smooth
    only when both were smooth with shared tangent).
  - `Close Curve`, add point on segment, split at anchor, and delete point.

## Pen Tool (`P`)

- Click places a straight point; click-drag authors handles (click-vs-handle
  threshold uses screen distance across zoom; authored handles live in document
  space). Holding `Space` while authoring repositions the pending anchor.
  Releasing it resumes handle editing from the new position.
- Hover previews exact action: close path, continue path, add point on segment
  (press-drag inserts and authors handles in one gesture), or delete point.
- Closing a contour keeps vector editing active with the closing anchor
  selected; `Esc` ends the active drawing gesture without exiting vector edit.
- Modifiers: `Cmd` temporarily hands off to direct point editing; `Alt/Option`
  click toggles corner/smooth, `Alt/Option` drag breaks one handle side; `Shift`
  constrains handle angles in 45° increments. A curve that extends past its
  endpoint and turns back retains that turn on the canvas and in SVG.

## Corner Rounding

- Eligible closed contour corners show on-canvas radius handles (open endpoints
  are ineligible until closed). Dragging with no selection rounds all eligible
  corners; dragging with selected corners rounds only those.
- Rounding tracks pointer direction monotonically, clamps to the largest stable
  radius (subdued warning at limits), materializes canonical trim points, and
  cancels cleanly on `Esc`/pointer cancel with no undo step.

## Booleans & Compound Paths

- **Destructive booleans** (`Unite`, `Subtract`, `Intersect`, `Exclude`): Combine
  closed same-parent shapes, paths, or vectors into one selected vector (reusing
  an existing parent vector for sibling paths), inheriting frontmost appearance
  in one undo step. When a Layers range includes a vector and its child
  paths, the vector counts as one operand.
- **Non-destructive compounds** (`Make Compound Path` / `Release Compound Path`):
  Vector container with one live operation (default `Unite`) controlled by
  child layer order, regardless of selection order. The result has no
  overlapping internal strokes. Ordinary clicks pass through cutouts, while
  direct editing can still target the source paths. Releasing restores those
  paths in layer order. Path fill rules stay separate from compound operations.

## SVG Import

- Menu import, asset adds (viewport-centered), and OS `.svg` drops (drop-point
  centered) produce one selected group (`Imported SVG` or asset title) inside
  the artboard under the placement point, removable in one undo step. SVGs with
  PunchPress `punch:*` metadata restore their editable document instead.
- Preserves non-empty groups (names/opacity), paths/compound paths, live text
  (single-line nodes, circle/arch `textPath` curves), deduplicated base64
  PNG/JPEG images, solid/linear-gradient appearance layers, and hidden state.
  Never simplifies vectors.
- Reports unsupported/approximated features (clip paths, masks, filters, radial
  gradients, missing fonts, etc.) in a single summary toast; missing fonts are
  flagged, never swapped.

## Related

- [SVG import reference](../reference/svg-import.md)
- [Vector render surface pipeline](../decisions/vector-render-surface-pipeline.md)
- [Overlays & interaction internals](../internals/overlays-and-interaction.md)
