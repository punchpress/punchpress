---
summary: Records the engine-owned node render contract for geometry, frames, hit testing, selection, transient previews, and scalable node extension.
read_when:
  - adding or changing a node type
  - changing render geometry, selection frames, hit bounds, export geometry, or transform previews
  - debugging large-selection drag cost or a mismatch between rendered artwork and selection chrome
---

# Node Render Contract

Status: Accepted 2026-03-24

The engine owns node geometry, frames, and hit testing, and React renders them.
A new node type implements `NodeCapabilities`
([Editor API](../reference/editor-api.md#node-capabilities)) instead of adding
canvas special cases. Measuring the DOM is an escape hatch for browser-only
editing, never the source of normal bounds.

## A frame's bounds are not where the node is

A frame is overlay output: its `bounds` are the unrotated box, and its
`transform` rotates that box when drawn. Canvas geometry that must match what
the user sees (selection bounds, marquee, snapping, artboard reparenting,
placement) reads the rotated outline from `editor.nodes.getWorldCorners` or its
axis-aligned `editor.nodes.getWorldBounds`, never a frame's `bounds`.

The `no-engine-frame-geometry` lint rule enforces this in the engine outside
node capabilities and selection queries. The rare site that truly needs the
unrotated box suppresses it with a reason.

## A drag doesn't change the document

1. The engine stores one transient preview transform.
2. Selected nodes render through their normal geometry and base frames.
3. The canvas applies the shared transform to the moved layer.
4. The engine commits the final transforms once, when the drag ends.

Rewriting the document on every frame is what made large selections slow.
