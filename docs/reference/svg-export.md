---
summary: Defines SVG export expectations for visible editable nodes, artboard crop boundaries, vector surfaces, text outlining, and production output.
read_when:
  - changing engine export code, selected artboard export, SVG serialization, or text/vector bake behavior
  - debugging exported SVG bounds, hidden nodes, missing artboard clipping, or editable-source metadata assumptions
---

# SVG Export

SVG export produces production output from editable document state.

## Contract

- Export reads the current document, not transient hover or drag state.
- Hidden nodes are excluded.
- Selected artboard export uses the artboard bounds as crop boundary.
- Whole-document export clips each artboard's children to its bounds.
- Artboard background is included when set. A `null` background exports
  transparent.
- Pixel output (PNG, JPG, headless render) omits the editable-document
  metadata.
- Text may be converted to outlines for production reliability.
- Vector and path nodes export from current editable source and composition
  semantics.
- Visual geometry may be baked for viewers; inline `punch:*` attributes remain the editable source of truth.

## Boundaries

Export should not persist renderer caches, Paper sessions, overlay chrome,
selection state, or viewport state.

## Renderer support

Chromium is the print renderer, and export targets what it draws.

- Clip groups composite the clipped layers with an `feImage` that references
  the base by id, placed the way Chromium places it. Firefox does not draw
  element references in `feImage`, and other renderers may place them
  elsewhere, so there the clipped layers disappear or shift while the base
  and its shadows still paint.
- Layer masks are alpha-coded PNGs inside `<mask mask-type="alpha">`. A tool
  that ignores `mask-type` and reads luminance hides the masked layer.
