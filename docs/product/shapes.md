---
summary: Defines live shape nodes (polygon, ellipse, star), Shape tool placement, live shape editing, corner radius controls, and conversion to freeform path artwork.
read_when:
  - changing polygon, ellipse, or star creation, Shift drag sizing, corner radius, live shape editing, or shape-to-path conversion
  - deciding whether a shape edit preserves live shape controls or converts to path artwork
---

# Shapes

Shape nodes are live parametric vector objects (`polygon`, `ellipse`, `star`)
that keep high-level controls until a topology or bezier edit requires freeform
path artwork. Rectangles are 4-corner polygons.

When shapes overlap, clicks follow the painted curve of an ellipse or rounded
corner. Clicking through a cutaway corner selects the visible artwork behind it.

## Shape Tool Placement

- Click placement creates ergonomic whole-number starter dimensions; drag
  placement uses exact drag bounds (`Shift` locks `1:1`; `Esc` cancels placement
  and removes the preview without creating a node).

## Live Editing & Corner Radius

- Entering direct edit (double-click, Node tool `A`, or clicking a shape while
  Node is active) keeps the shape selected, replaces object transform chrome
  with shape-editing affordances, scopes marquee selection to shape anchors, and
  allows body drags when no anchor/handle is targeted.
- Polygon and star shapes expose live corner radius while corners remain
  eligible. Bulk edits apply to all eligible corners when none are selected;
  selected-corner edits affect only selected logical corners; shared values
  clamp to a stable shared maximum instead of jumping to `0` or `Mixed`.
- Shapes never switch between live families.

## Conversion To Path

- Shapes convert to freeform path artwork (standalone path for single contours,
  vector container for multi-contour/grouped results) when topology or bezier
  edits break the live family, or on explicit `Convert to path`.
- Conversion preserves visible geometry and styling, after which shape-specific
  controls disappear.

## Related

- [Vector, paths & SVG import](vector-and-paths.md)
