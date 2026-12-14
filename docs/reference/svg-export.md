---
summary: Defines SVG export contracts, Chromium print-renderer behavior, and the headless `@punchpress/render` CLI and API for PNG/SVG output.
read_when:
  - changing engine export code, selected artboard export, SVG serialization, or `packages/render`
  - rendering a document headlessly (CLI, server, agent screenshots) or debugging export/render mismatches
---

# SVG Export

SVG export produces production output from editable document state.

## Contract

- Export reads the current document, not transient hover or drag state.
- Hidden nodes are excluded.
- Selected artboard export uses the artboard bounds as crop boundary.
- `editor.document.exportLayers(ids, { transparent })` returns production SVG, width and height. Selected containers include their descendants. The optional flag omits frame backgrounds.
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

The editor's raster export uses automatic rendering at the requested pixel
size by default. Smooth and Nearest neighbor render at source size first,
then resample the pixels. PNG stores density in pHYs and JPEG stores it in
JFIF. Display P3 requires a compatible canvas and an embedded ICC profile.
SVG keeps its own dimensions and bypasses raster settings.

- Clip groups composite the clipped layers with an `feImage` that references
  the base by id, placed the way Chromium places it. Firefox does not draw
  element references in `feImage`, and other renderers may place them
  elsewhere, so there the clipped layers disappear or shift while the base
  and its shadows still paint.
- Layer masks are alpha-coded PNGs inside `<mask mask-type="alpha">`. A tool
  that ignores `mask-type` and reads luminance hides the masked layer.

## Headless Render (`@punchpress/render`)

`@punchpress/render` runs the engine's SVG export in Node/Bun and rasterizes in
headless Chromium (`playwright-core` `chromium-headless-shell`) using the same
`rasterizeSvg` path as in-app Export.

```bash
punchpress render doc.svg --frame Print --font Brand.otf --dpi 300 --out print.png
```

| Flag                             | Meaning                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| `--frame <id\|name>`             | Frame (artboard) at native size (unique name).                                        |
| `--node <id\|name>`              | One node's drawn ink (rotation, effects, group children), snapped out to whole units. |
| `--region x,y,w,h`               | Box in document units (frame-relative with `--frame`).                                |
| `--format png\|svg`              | Defaults to `--out` extension.                                                        |
| `--scale <n>`                    | Pixels per document unit (default `1`).                                               |
| `--dpi <n>`                      | PNG `pHYs` (default `300` for frames, `72 * scale` otherwise).                        |
| `--fonts <dir>`, `--font <file>` | `.otf`, `.ttf`, `.woff` faces (repeatable).                                           |

### Programmatic API & Rules

- `renderDocument(request)` renders once; `createRenderer({ timeoutMs })` reuses one Chromium (`{ render, close }`). Request accepts `{ document, target, format, scale, dpi, fontFaces }` and returns `{ bytes, width, height, mimeType }`.
- SVG output never launches Chromium and preserves `punch:*` metadata; PNG strips it.
- Every visible text face in the target must match `fontFaces` by family, weight, and style, or `MissingDocumentFontsError` is thrown.
- Remote/file image assets are inlined before rasterizing (unreadable fails); hidden targets, empty regions, and non-positive scale/dpi are rejected.
- PNG limits: 16,384 px per side and 100 MP (`RenderLimitError` reports max fitting scale; nothing clamps).
- Software raster + forced sRGB produces byte-identical PNGs for the same Chromium/OS/CPU. On Linux: `bunx playwright install --with-deps chromium-headless-shell`.
