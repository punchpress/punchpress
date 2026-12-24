---
summary: Defines the finite stable Canvas2D Raster runtime, Brush/Eraser/Crop targeting, resident Canvas ownership, dirty-patch history, mask strokes, and async output boundaries.
read_when:
  - changing resident Raster canvases, Brush/Eraser/Crop execution, dirty patches, Frame clipping, surface caching, mask strokes, or pointer-release behavior
  - debugging Raster strokes that lag, shift, flash, duplicate, disappear, or change identity across pointer release, resize, undo, or export
---

# Raster Runtime

Raster editing is a finite engine behavior backed in the browser by one stable
full-resolution Canvas2D surface per resident Raster. That Canvas is both
editing memory and the rendered source—there is no working-versus-committed
presentation swap, tiled storage, or hidden original-source plane.

## Ownership

| Layer                 | Responsibility                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Engine Stroke runtime | Finite target lock, input clipping, Dabs, one history boundary, content-bound updates, and 8-bit mask planes.                                    |
| Canvas2D runtime      | Stable surface identity, decode, direct mutation, exact dirty patches, presentation subscription, snapshot, resize resample, and cache eviction. |
| React renderer        | Mount the resident Canvas, select crisp/smoothed sampling from zoom, and publish viewport-clipped high-zoom windows atomically.                  |
| File / export clients | Await an encoded snapshot of the latest committed revision.                                                                                      |

## Targeting & Editing Plane

Brush resolves the active layer at pointer-down and locks that target and
settings snapshot for the Stroke (deferred gestures clip segments before Dab
generation; exiting and re-entering continues the same Stroke without replaying
off-plane distance; outside-only gestures allocate nothing):

| Active target                                   | Result                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| Writable Raster                                 | Mutate its resident surface (`source-over` for Brush, `destination-out` for Eraser). |
| Empty layer in a Frame                          | Materialize as a Raster at first intersection.                                       |
| Frame                                           | Create one child Raster at first intersection.                                       |
| Hidden, locked, incompatible, or empty document | Disabled no-op.                                                                      |
| Eraser without a writable Raster                | Disabled no-op (never creates or expands content).                                   |

- Imported PNG/JPEG assets decode at orientation-corrected natural integer
  dimensions. Display allocates the source plane first. Brush expands the
  surface to the writable frame when needed, retaining off-frame pixels.
  File output tracks the source and committed dirty rectangles in pixel
  coordinates to omit unused editing space without reading back the canvas.
  Collaboration checkpoints keep the full surface for in-place adoption.
- A Frame child uses its Frame as the writable plane even when painted bounds
  are tight. Crop stores a writable rectangle matching the local image bounds.
  Brush and Eraser respect both that rectangle and the Frame clip polygon.
  The source plane retains hidden pixels for later Crop and transform edits.
- During a stroke the renderer shows the visible and writable areas of the
  resident Canvas. This keeps thin strokes and segments crossing a Frame edge
  visible between input samples. Only committed paint expands layer bounds.
  Keep transparent padding around the ink on release and when reopening a
  saved Frame plane. Clipping the filtered result to the tight layer bounds
  a second time dims thin lines. A deliberate Crop still limits the view.
- `resolveSurface` returns the same Canvas-backed surface while resident; React
  never replaces an authoritative surface with a content-only decode. Inactive
  surfaces may encode and evict once no history entry depends on them; document
  reset releases all retained surfaces.
- The finite dimension/area guard is the allocation limit; viewport zoom never
  expands a Raster plane.

## Resize, Crop & History

- **Stroke patches:** The first mark captures its original pixels. When a
  stroke reaches a new edge, the adapter saves a strip ahead of it so nearby
  samples can reuse that copy. Repeated copies from a changing Canvas can
  force the browser to snapshot its entire backing store for each input.
  Only the exact dirty rectangle goes into Undo
  and Redo or changes layer bounds. Cancel restores that rectangle without a
  history step. Pointer release needs no full-plane clone, readback or PNG
  encoding.
- **Resize:** Previews via transformed geometry, then resamples the full
  retained plane once into an integer-size detached Canvas and publishes
  geometry + surface swap atomically as one history step. The committed Canvas
  keeps the preview's scaled size and offset, including any transparent padding.
  The canvas restores the writable Frame shell as soon as the resize preview
  ends, so the new SVG viewBox and shell dimensions appear in the same paint.
  Only one resize may
  target a Raster (new resize, load/reset, delete, Undo/Redo cancels pending
  publication; Brush/Eraser reject pending targets).
- **Crop:** Offsets the visible/writable window without introducing resize scale.
- **Dirty state:** Raster-only history revisions participate in document dirty
  state even while synchronous JSON snapshots still hold the last encoded `src`.

## Presentation, Async Output & Mask Strokes

- Pointer release is a visual no-op: the same Canvas stays mounted. At high
  zoom, React draws viewport-clipped exact windows offscreen then blits in one
  draw so panning never flashes cleared frames.
- Below half a device pixel per source pixel, filter the visible source into a
  screen-sized Canvas. At a visible Crop boundary, isolate the cropped samples
  before filtering so hidden colors cannot bleed into the edge. The Crop tool
  itself can still show the full source. During input, merge changed rectangles
  per animation frame and include a two-pixel margin for the filter.
- Zoomed-out Frame previews clip the same source rectangle as the full canvas.
  Repaint the affected preview when its image loads, the resident canvas changes,
  or a stroke or history step changes pixels in place.
- Save, Scratchpad autosave, and Export use `editor.document.serializeAsync()` to
  snapshot the latest committed Canvas away from pointer release (applying
  exact rollback strips if a Stroke is active so uncommitted pixels never leak).
- Duplicate and Alt-drag copy edited pixels directly into a separate resident
  Canvas. Untouched layers can still share the source asset. The browser's
  synchronous Copy event reuses a cached PNG or encodes the committed pixels
  for the clipboard. These paths use the same rollback strips as Save.
- **Mask strokes:** When a layer mask is targeted, the runtime runs
  `MaskStrokeSession` on engine-owned 8-bit planes (`editor.maskSurfaces`,
  keyed by mask `src` + bounds) instead of Canvas2D, so values round once and
  tests run headless. Strokes write `before + (gray - before) * min(coverage,
  opacity)`, commit as one dirty-tile effect, and encode to gray+alpha PNG only
  on save/export. Display reads `editor.appearance.masks.getPixels` /
  `editor.appearance.masks.subscribePixels`.

## Pixel previews

Free Transform and adjustments read an immutable resident RGBA snapshot.
The display resolver supplies a separate preview canvas to normal and
composited layers. Save and export continue reading committed pixels.
A transform maps the selection plane through an inverse homography and
samples premultiplied colors from the original. Apply uses cubic filtering
and groups the surface swap, any frame expansion and the selection change
into one history step. Cancel drops the preview.

## Hosted image tools

Vectorize, Remove background, Analyze and the Inspector call fixed endpoints
under `https://api.punchpress.app/v1/`: `vectorize`, `remove-background`,
`analyze-image` and `inspect-image`. **Settings → Image tools** stores one key
for all of them. The Electron main process encrypts it via safeStorage and
makes every request. The bridge can check, save, remove, run and cancel. It
has no key getter. The key file is still `vectorizer-key.bin`, so keys saved
before the other tools existed keep working.

An image is uploaded only when a person or a connected agent runs a tool on
it. `openImageJob` in `apps/web/src/platform/image-tools/` is the shared path
for reading the visible crop, sending, canceling and dropping late results.
Changing the picture during a job fails that job. Cancelling stops the
request, but a server job already in progress may still finish.

`availability.ts` lists which tools releases show, in the panel and to agents.
The others show only in development builds. Turn a tool on after it passes
against the production endpoint.

Uploads other than traces use the image's own pixels, scaled down only to fit
25 megapixels, 16,384 px a side and 20 MB per request. A cutout of a larger
image applies the returned alpha to the original pixels, so the result keeps
full resolution.

Remove background needs an opaque image, because the service returns an image
that already has transparency unchanged. The app checks this before it
uploads. Apply adds the cutout above the source and hides the source in one
history step. A cutout has no stored link to its original.
`document.images.getCutoutOriginal` finds the hidden image just below it by
name and size, and Analyze and the Inspector then compare the two. Moving or
renaming either layer ends the comparison.

The Inspector response is a full HTML page of up to about 270 MB. It streams
into its own sandboxed window with an in-memory session, no preload and no
network. The page can save a note through the system dialog and write to the
clipboard. It cannot navigate, open windows, read storage or reach the editor.

Agents get `remove_background` and `vectorize_image` over the desktop MCP
server through the same jobs. Each tool sets its own `timeoutMs`, because the
default bridge limit of 30 seconds is shorter than a cold start. Hosts without
image tools don't list them.

The desktop tests use `apps/desktop/tests/image-tools/fake-service.ts`, a local
server that follows the HTTP contracts and accepts only its own `FAKE_KEY`.

## Vectorization

Only **Trace image** sends a PNG of the visible crop. Recoloring, comparisons
and applying the returned layers stay local. Changing settings invalidates the
preview and waits for an explicit new trace.

The dialog starts in Auto with Print selected. Flat and Ink hide the finish
controls and request Print. Only Halftone sends dot spacing and angle. Preserve
omits the HTTP finish parameter so the API can fit supported linear gradients
to eight stops. The API default for other clients stays Preserve.

### Private local builds

Set `PUNCHPRESS_VECTORIZER_PATH` in the repository's ignored `.env.local` to the
absolute root of an authorized vectorizer checkout, then restart Vite. This
integration was tested with vectorizer commit `95a1608`. Without the path the
web-only action stays hidden and the private implementation is absent from the bundle.
Enabled builds contain the algorithm. Keep them private.

Select a visible, unlocked image and choose **Vectorize** in Properties.
Masked and clipped inputs, clipping bases and active raster operations are
excluded. The preview captures the visible crop from the resident canvas or
decoded source. It fits the long edge to at most 4096 pixels. In private local builds a dedicated
worker traces locally. Cancel terminates it. Changing trace options starts a
fresh trace, while editing an ink reuses the existing geometry. Split compares
the source with the proposed SVG. Radial gradients and ramps over eight stops
use a flat palette because the document supports only linear ramps of up to
eight stops. Both paths tell the user when a 16-color retrace was necessary.

Apply creates an editable group above the source and hides the raster in one
history operation. The new group inherits opacity and blend mode. Paths retain
cubic handles, nonzero winding and holes. Separated marks of one color can
share a path when moving them together crosses no overlapping paint. Exact
rectangles and ellipses can become native shapes. Use **Selection colors** to
recolor the group or select a child to edit its points. Regular documents store
these nodes and reopen without the tracing package.

## Related

- [Images & raster](../product/images-and-raster.md)
- [Raster engine contracts](../reference/raster-engine-contracts.md)
- [Resident Canvas2D decision](../decisions/raster-resident-canvas-surface.md)
