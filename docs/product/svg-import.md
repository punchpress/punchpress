---
summary: Defines SVG import behavior for menu imports, OS drops, and asset adds, covering editable groups, paths, text, images, gradients, placement, and the unsupported-feature report.
read_when:
  - changing SVG drop, SVG menu import, group preservation, path, text, image, or gradient conversion, naming, placement, or the import report toast
  - debugging imported artwork that flattens, lands in the wrong place, loses holes, drops text or images, or creates unexpected groups
  - deciding whether an SVG feature should become editable PunchPress content or be reported as unsupported
---

# SVG Import

SVG import brings external artwork into PunchPress as editable document
structure: groups, paths, live text, and image layers. Imported SVGs behave
like native content, not like one opaque image. The main source is layered AI
output (Nano Banana `svg_layering`): live `<text>`, `<g>` layers, and base64
PNG or JPEG layers.

## Import Paths

- Users can import SVG from the document menu, drop a `.svg` file from the OS
  onto the canvas, or add an SVG asset from asset search.
- Menu import and asset adds center the artwork in the current viewport. Drop
  import centers it on the drop point.
- Artwork lands as one selected group named `Imported SVG` (asset adds use the
  asset title), inside the artboard under the placement point when there is
  one.
- One undo step removes the whole import, image assets included.
- An SVG exported from PunchPress with its embedded document restores that
  document instead (see [Documents](documents.md)).

## Structure

- Non-empty SVG groups are preserved as PunchPress groups and keep their name
  and opacity. Empty groups are dropped.
- Paths and basic shapes become editable path nodes; compound paths keep all
  contours in one node.
- Each line of SVG text becomes a live text node with the SVG's font family,
  weight, style, size, color, and letter spacing. Multi-line text becomes a
  group of single-line text nodes.
- Text set on a curve keeps its curve: text on a circle becomes circle text,
  and text on any other arc becomes arched text.
- Base64 PNG and JPEG images become image layers. Identical images share one
  asset.
- Solid fills and strokes, and linear gradients, stay editable appearance
  layers.
- Hidden SVG content imports as hidden layers.

## Report

Import never drops content silently. When something could not be represented
exactly, one toast counts it by kind: unsupported features (clip paths, masks,
filters, markers, blend modes, unknown elements, CSS stylesheets), unsupported
paints (radial gradients and patterns fall back to a solid color or none),
unsupported or linked images, approximated details (text position without
font metrics, text on a curve, shifted text baselines, skewed text or images, mixed styles in
one line), empty shapes, and fonts the editor does not have. Missing fonts are flagged, never swapped.

## Fidelity

- Normal canvas rendering may optimize dense or large imported groups as one
  compiled vector surface. Editing, layers, selection, save/load, and export
  use the canonical editable groups and paths.
- Import does not simplify vectors.
- Clip paths and masks import their content unclipped until masks exist.
