---
summary: Explains engine export ownership for document export, selected artboard export, SVG node serialization, raster asset resolution, visible-node filtering, and production baking.
read_when:
  - changing `packages/engine/src/document/export.ts`, `document/svg-export/`, `masks/`, selected artboard export, or text/vector bake behavior
  - debugging exported bounds, hidden content, artboard crop, image crop, masks, background, alpha flattening, or SVG serialization
---

# Export Pipeline

Export converts editable document state into production output.

## Ownership

- Engine document actions expose export commands.
- Node export helpers serialize node output.
- Artboard export crops to selected artboard bounds.
- `@punchpress/render` owns SVG-to-pixels (`rasterizeSvg`, PNG metadata) for
  both the app and the headless [render command](../reference/render-command.md).
- Platform adapters save the exported bytes.

## Rules

- Export reads durable document state, not transient editor state.
- Hidden content is excluded.
- Image export resolves raster assets, applies crop, applies explicit masks, and
  preserves or flattens alpha according to the requested output format.
- Export may bake text and vector output.
- Inline `punch:*` attributes and workspace folders remain the editable source of truth.

## SVG Structure

`document/svg-export/` walks the node tree in paint order, so groups, masks,
and clip groups keep their structure. Each node is one layer: masked content,
then its shadow filter, then opacity, placed by its transform. PNG and JPG
export draw that SVG to a canvas in the browser, so every mask must be
expressible in SVG. One id allocator per export names every definition.

- `masks/mask-plan.ts` resolves a node's layer and vector masks and groups
  siblings into clip groups. Renderers read the plan, not the raw fields.
- A layer mask is an alpha `<mask>` drawn by one filter: `feImage` of the mask
  PNG at its bounds, `outside` filled around it, blur (σ = feather / 2), then
  density. An unpainted mask is a uniform alpha.
- A hard vector mask (density 1, no feather, not inverted) is a `<clipPath>`;
  otherwise it is an alpha `<mask>` through the same blur and density steps.
- A clip group composites its clipped stack `atop` the base with one filter
  whose `feImage` references the base's masked content by id, so the group's
  alpha is exactly the base's. The base's shadows paint underneath on their
  own and do not clip. Chromium places an element `feImage` at its subregion
  origin, so the referenced copy is shifted back by it.
