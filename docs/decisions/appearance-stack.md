---
summary: Records the appearance stack decision (ordered fills, strokes, and effects), the render plan shared by canvas and export, compositing, paint order, stroke, gradient, shadow, and bounds rules, measured costs, and rejected alternatives.
read_when:
  - changing fill, stroke, gradient, shadow, or node opacity data, rendering, export, or panel controls
  - adding a paint kind, stroke alignment, blend mode, or effect such as inner shadow or offset outline
  - debugging a mismatch between canvas appearance, text-edit preview, SVG export, and PNG export
  - deciding whether shadow or stroke extents belong in ink, selection, or hit bounds
---

# Appearance Stack

Status: Accepted 2026-10-07. Fields and limits are in
[Punch format](../reference/punch-format.md), behavior in
[Appearance & masks](../product/appearance-and-masks.md).

## One plan, every renderer

`packages/engine/src/appearance/` builds one render plan from durable state. The
canvas, text-edit preview, dense surfaces, and SVG export all paint it, and PNG
export rasterizes that SVG. A new renderer uses the plan too, so canvas and
export can't drift.

## Data rules

- Colors are opaque `#rrggbb`. Transparency is always a layer, stop, or shadow
  opacity, so one value owns it.
- A path inside a vector has no effects. The vector owns them, because
  overlapping children would shadow their siblings.
- Shadow blur uses the CSS `box-shadow` meaning: `stdDeviation = blur / 2`.
  Offsets and blur are node-local, so shadows rotate and scale with the object.
- Geometry, hit regions, and compiled vectors depend only on a paint _extent_:
  whether any fill is enabled and the widest enabled stroke. Color, opacity,
  cap, join, and order edits never rebuild geometry.
- A fill and the stroke right after it share one element only when the object
  has a single path. With several paths, each draw is a pass across all of them,
  so every stroke paints above every fill.

## Compositing

These hold on the canvas, in dense surfaces, and in export:

- Each paint node is one opacity group around its content and shadow together:
  the filter runs first, then opacity. CSS, SVG, and Figma all do this.
- A group with opacity below 1 or any enabled effect is **isolated**: children
  composite first, then the group's effects and opacity apply to the result.
  Other groups get no extra layer, because isolating them would look the same.
- Each opacity or effect has exactly one owner. Nothing is multiplied into
  leaves at an isolation boundary.
- An artboard clips after its groups' filters, so content outside it still casts
  shadows back inside. Its own opacity fades the content, not the background.

**Paint order** is fixed: shadows, outside strokes, fills, then center and inside
strokes. Within each band, layers paint in list order. Outside strokes go below
fills even though each is masked to its own shape, because one glyph's ring can
overlap the glyph next to it.

**A group's descendants are contiguous in paint order.** The engine puts them in
order on load, insert, reparent, reorder, and paste instead of rejecting the
input. Renderers rely on this and never work around interleaving.

## Stroke alignment

Aligned strokes are SVG-native, as in Figma; there is no offset geometry in
the render path. Canvas and export render the same engine element tree
(`buildAppearanceElements`), so they cannot drift.

- **Inside:** a `2w` center stroke clipped (`clipPath`, `clip-rule` = the
  path's fill rule) to the path's own fill region.
- **Outside:** a `2w` center stroke under a luminance `mask`: white over the
  reach box, black over the path's fill region (honoring its fill rule). The
  reach box is the path's local bounds grown by `w × miterLimit` (miter),
  `w·√2` (square caps), or `w`, plus slack for flattened bounds. A
  translucent fill never shows the stroke's inner half.
- **Per path.** The clip or mask sits on the element that carries the path
  transform, so its geometry is path-local. Each glyph or vector child aligns
  against its own shape; warped text, which is one merged outline, aligns
  against the merged shape.
- **Open contours.** Inside and outside are relative to the region the fill
  paints, so open contours in a path that also has a closed contour close
  implicitly, as SVG fills them. An object whose paths have no closed contour
  at all strokes on center, and the panel says so.
- **Accepted artifact.** Only the antialiased edge. With edge coverage `c`, an
  outside ring meets its fill at `c + (1 − c)²` coverage, a faint background
  seam of at most 25% at half-covered pixels. An inside ring over its fill
  reaches `2c − c²`, a slightly firmer edge with a fill-colored fringe.
- **Gradients** on aligned strokes keep the unstroked paint box; only the
  stroke width doubles.

## Gradients

- **Paint box.** Every geometry output carries `paintBox`, its unstroked
  bounds: text layout bounds, a shape's flattened contour bounds (the same
  algorithm paths use, so converting a shape keeps its gradient), a path's raw
  bounds. Vector entries carry their child's box in the child's local space;
  compiled compound and boolean results carry the result's bounds.
- **Paint space.** Leaf art paints in node space: glyph layout transforms are
  undone per glyph with a `gradientTransform` built from numeric layout
  matrices, so one ramp spans the whole text. Vector children paint in their
  own local space, where the entry transform only places them.
- **Mapping.** `userSpaceOnUse` coordinates are `minX + u × width`, likewise
  for y; a collapsed axis maps to its minimum. A zero-length vector paints the
  last stop's color and opacity.
- **Angle.** The angle is measured in node-local units through the paint box,
  so a 45° gradient on a 200 × 100 box looks 45°.
- **Conversion.** Solid → linear fades the color from opacity 1 to 0, left to
  right. Linear → solid keeps the first stop and folds its opacity into the
  layer. Add fill copies the top fill's paint.
- **Live color preview.** The engine derives a preview copy of each targeted
  node with only the previewed fields rewritten (`editor.selection.colors.getPaintNode`), and
  only those nodes re-render. It targets exact fields, layers, and stops, and
  carries alpha.
- **Fallback text** (font not loaded) paints a gradient's first stop.

## Shadows

- Several shadows branch from the same `SourceAlpha` in one filter graph.
  Chained `drop-shadow()` would shadow the earlier shadows.
- On the canvas, a group with one shadow uses CSS `drop-shadow()`, which is much
  cheaper to re-filter while children move. Its length is the Gaussian
  deviation, so it takes `blur / 2`. Several shadows use `filter: url()`.
- That SVG filter sits on a zero-size box. It works because Chromium resolves
  numeric `userSpaceOnUse` regions there, so keep the regions numeric.
- The filter region is the paint ink plus 4σ around each offset shadow, in sRGB.
  Blur 0 skips `feGaussianBlur`.
- Resizing or rotating a group scales and rotates its effect offsets in the same
  commit, because groups have no transform of their own.

**Known gaps:** a raster image's pixels are cropped to the viewport, so its
offscreen part casts no shadow until it scrolls into view. Group resize and
rotation previews re-filter every frame. A group's filter region doesn't follow
live text edits until they commit. Raising a 0% shadow's opacity previews without
that shadow in group layers until the edit commits.

## Moving art

- A drag moves the highest fully covered group or artboard as one element and
  writes only its `transform`. Its descendants and filters are untouched, so
  Chromium reuses the filtered result. Partial selections move shell by shell.
- One exception: a zoomed-in raster inside a moving group changes its crop as
  pixels enter the window, which re-filters the group.
- Only shells whose own art has effects stay on `translate3d` layers. A stacking
  context is not a guaranteed cached bitmap, so more layers don't mean faster.
- Shells never grow for shadows, because the transform pivots at the frame
  center.

**Measured 2026-10** (production build, GPU raster, DPR 1). Dragging 16 shadowed
sections went from a median of 25–33 ms per frame to 16.6 ms (p95 50 to 17.7),
and with two shadows each from 42–50 ms to 16.6 ms (p95 84–108 to 18–25). What
remains is Chromium layering thousands of paint chunks: about 11 ms per frame
when every leaf is its own shell, 7 ms when the art is one dense surface. Zoom stops, pans, and drags cost nothing extra with
shadows. A continuous pinch over 200 shadowed nodes runs 2.5× (hard) to 3.5×
(blur 24) the plain p95, over our 1.25× target. SVG shadows stay anyway, and making pinch cheaper is a
product decision about reusing rasters.

## Bounds and hit testing

- **Selection frame:** the geometry plus half the
  center stroke width, the full outside width, and 0 for inside. Miters do
  not count.
- **Ink bounds:** the conservative extent. Miter protrusion (`miterLimit ×
  w/2`) and square caps (`w·√2/2`) count, and so do shadows. Layers that are
  disabled or have zero alpha do not count.
- **Uses of ink bounds:** filter regions, dense-surface frames, and export
  extents. Shells do not grow. Shadows paint through the `overflow-visible`
  `<svg>`, so the transform pivot and the shell hit button stay on the frame.
- **Hit testing:** follows alignment. Each hit region carries an inside and
  an outside reach (center contributes `w/2` to each, aligned strokes `w` to
  their side); a point inside the fill region tests the inside reach and a
  point outside tests the outside reach, as a distance band. Joins and caps
  are approximated by that band. A 3-unit interaction tolerance applies on
  both sides so thin and aligned strokes stay grabbable. The fill region
  closes open contours, as SVG fills them.
  - fills: any enabled fill counts, at any opacity
  - no enabled paint: the node falls back to its paint box
  - shadows: never hit
- **Group resize:** scales shape and text stroke widths, all shadow offsets
  and blur, vector-container effects, and the group's own effects. Child-backed vectors resize through
  their descendants.

## Export

SVG export writes one concrete `<path>` per layer with stable, escaped ids and
only SVG 1.1 filter primitives. It targets the app's Chromium, both for PNG and
for SVG viewed in Chromium. Other SVG readers are best effort.

## Rejected alternatives

- **Compiled offset outlines for alignment.** Exact rings with no edge seam,
  but measured far too slow for live width scrubs and typing (offset only,
  system fonts at 100 px, a 36–41 glyph line): paperjs-offset 2.2.1 took
  120–420 ms outward and up to 1.7 s inward per line, and its 0.5-unit tuck
  70–217 ms per glyph (2.7–8 s for an outside stroke); clipper2-ts 2.0.1 took
  55–275 ms per line and 2–17 s for ~430 glyphs, or 0.4–4 ms per unique
  glyph (10–115 ms per novel width) with per-glyph caching, which warped text
  cannot reuse. Product chose the SVG-native seam instead.
- **World-space ("global light") shadows.** Under non-uniform scale they need
  a skewed Gaussian, and a rotation preview would rebuild the filter every
  frame.
- **One interleaved fill and stroke list.** Paint order is fixed by kind and
  alignment instead.
- **Effects on vector child paths.** Overlapping children would shadow their
  siblings.
- **Flattened group opacity** (multiplying group opacity into each leaf).
  Overlapping translucent children double-darken, and group shadows become
  impossible.
- **Always isolating groups.** It adds a compositing layer per group with no
  visual change when opacity is 1 and there are no effects.
- **Growing shells to ink bounds.** The shell transform pivots at the frame
  center, so shadow edits would move rotated art.
- **`<use>` in export.** It is SVG2 `href` and breaks SVG 1.1 tooling.

An **Offset Path / Outline Stroke command** is future work. It runs once on
demand, so the per-frame cost above doesn't rule it out: clipper2-ts per glyph is
the fastest candidate, and paperjs-offset keeps curves.
