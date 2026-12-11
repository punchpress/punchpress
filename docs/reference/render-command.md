---
summary: Defines the headless render command and `@punchpress/render` API for PNG and SVG output of frames, nodes, and regions with host-supplied fonts, limits, and errors.
read_when:
  - rendering a document without the editor (CLI, Factory server, agent screenshots)
  - changing `packages/render`, the shared SVG rasterizer, PNG metadata, or render limits
  - debugging a headless render that differs from in-app Export or fails on fonts
---

# Render Command

`@punchpress/render` turns a document into pixels with no person present. It
runs the engine's SVG export in Node or Bun and rasterizes in headless
Chromium with the same `rasterizeSvg` the app's Export uses.

## CLI

```bash
punchpress render doc.svg --frame Print --font Brand.otf --dpi 300 --out print.png
```

| Flag | Meaning |
| --- | --- |
| `--frame <id\|name>` | Frame (artboard) at native size. A name must be unique. |
| `--node <id\|name>` | One node's drawn ink (rotation, effects, group children), snapped out to whole units. |
| `--region x,y,w,h` | Box in document units; frame-relative with `--frame`. |
| `--format png\|svg` | Defaults to the `--out` extension. |
| `--scale <n>` | Pixels per document unit. Default 1. |
| `--dpi <n>` | PNG `pHYs`. Default 300 for frames, 72 × scale otherwise. |
| `--fonts <dir>`, `--font <file>` | `.otf`, `.ttf`, `.woff` faces, named by their own family and subfamily. Repeatable. |

## API

`renderDocument(request)` renders once. `createRenderer({ timeoutMs })` keeps
one Chromium for many renders and returns `{ render, close }`.

```ts
render({
  document,          // editable SVG bytes/text or store snapshot JSON
  target,            // { frame, region? } | { node } | { region }
  format,            // "png" | "svg"
  scale, dpi,
  fontFaces,         // PunchFontFace[] (tldraw TLFontFace): file:, data:, https: urls
}) // → { bytes, width, height, mimeType }
```

## Rules

- SVG output never starts Chromium and keeps the editable-document metadata.
  PNG output strips it.
- Text renders as outlined glyph paths. Every face the target's visible text
  uses must match a `fontFaces` entry by family, weight, and style, or the
  render throws `MissingDocumentFontsError` listing them. Text outside the
  target does not block it.
- A frame with `background: null` is transparent.
- Image assets stored at `https:` or `file:` URLs are inlined before
  rasterizing. One that cannot be read fails the render.
- Hidden frames and nodes, empty regions, and non-positive scale or dpi are
  rejected.
- PNG limits are 16,384 px per side and 100 MP. Past them, `RenderLimitError`
  reports the largest scale that fits. Nothing is clamped.
- Opaque raster pixels and every alpha value pass through exactly at scale 1.
  Translucent pixels' color can drift because Canvas2D stores premultiplied
  alpha.
- Output is byte-identical for the same Chromium build, OS, and CPU
  architecture. Chromium runs with software raster and a forced sRGB profile.

## Runtime

Playwright's Chromium headless shell (`playwright-core`). It needs no display.
On a Linux server:

```bash
bunx playwright install --with-deps chromium-headless-shell
```

Electron offscreen was rejected. On Linux it needs a display server and ships a
larger runtime for the same Skia pixels.
