---
summary: Defines PunchPress coordinate spaces, distinct geometry frame surfaces, and canvas cursor precedence rules.
read_when:
  - changing pointer-to-canvas conversion, zoom math, node frame queries, hit testing, overlay placement, or canvas cursor tokens
  - debugging geometry mismatches across zoom/pan/rotate/resize or cursor states that disagree with the active tool
---

# Geometry, Coordinates & Cursors

## Coordinate Spaces

| Space         | Meaning                                                 |
| ------------- | ------------------------------------------------------- |
| Screen/client | Browser pointer coordinates.                            |
| Viewport      | Scrolled and zoomed view through the infinite canvas.   |
| Canvas/world  | Document workspace coordinates.                         |
| Node local    | Coordinates before a node transform is applied.         |
| Path local    | Contour and segment coordinates inside a path node.     |
| SVG output    | Export or import coordinate system after normalization. |

- Convert pointer events from client to canvas before reaching engine behavior.
- Declare explicitly whether zoom-sensitive values are screen-space or canvas-space; screen-sized handles stay constant across zoom.
- Pixel-grid cells stay in finite Frame/Raster-local pixel space; grid strokes account for viewport zoom, node scale, and DPR so lines remain device-pixel-thin without altering document geometry.
- Durable node data stores document meaning, never viewport placement.

## Geometry Frames

Render, selection, transform, hit testing, and direct editing use distinct geometry surfaces that agree without collapsing into one object:

| Surface         | Purpose                                              |
| --------------- | ---------------------------------------------------- |
| Render geometry | Visual payload drawn on canvas.                      |
| Render frame    | World placement for render geometry.                 |
| Selection frame | Bounds and transform for selection and hover chrome. |
| Transform frame | Frame manipulated by resize and rotate affordances.  |
| Hit bounds      | Picking surface (may differ from visible bounds).    |
| Edit surface    | Shape or vector point-edit surface.                  |

- Frames are document-derived (never DOM-measured); transient gesture previews stay separate from durable frames.
- Hit testing uses the exact same transforms as rendering and selection.

## Canvas Cursor Precedence

Cursor state is semantic and resolved at the canvas boundary (never via per-node cursor props or raw CSS strings in engine geometry):

1. Active panning.
2. Active drag, transform, point, or handle gesture.
3. Pen concrete actions: close, continue, add point, delete point.
4. External visible path targets while path editing.
5. Transform handles and affordances (via semantic overlay cursor tokens).
6. Tool hover or placement state.
7. Default canvas cursor.

Brush and Eraser display their footprint only over a valid finite Raster target; invalid targets show the disabled cursor with no toast/sentence error.
