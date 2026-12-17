---
summary: Defines the per-node appearance stack (fills, strokes, gradients, shadows, extrusions) and layer masks, vector masks, and clipping masks.
read_when:
  - changing fills, strokes, gradients, drop shadows, extrusions, node opacity, or selection colors
  - changing layer masks, vector masks, clipping masks, mask painting, linking, apply, or mask view
---

# Appearance & Masks

## Appearance Stack

Text, shapes, and paths paint with an ordered appearance stack: up to 8 fills,
up to 8 strokes, and up to 4 effects per owner (multi-path vectors edit child
stacks together; vector child effects route to the parent vector).

- **Fills & strokes:** Each layer has paint (opaque `#rrggbb` solid or 2–8 stop
  linear gradient with per-stop opacity), layer opacity, and visibility. Strokes
  add alignment (`center`, `inside`, `outside`), width, cap, join, and miter
  limit. Outside strokes paint under fills (never showing through translucent
  fills); center/inside strokes paint over fills. Open-contour-only paths paint
  centered strokes and fill with SVG implicit closure.
- **Effects:** Shadows (`Hard`, `Soft`, `Retro`, `Glow`) and `Extrude` (depth
  along X/Y vector, single or banded; rebuilds live as text/warp edits; stroke
  stays on face). Depth paints behind the face; shadows cast from the combined
  silhouette and never extend hit bounds.
- **Opacity & selection colors:** Node opacity fades the whole node together.
  Group/multi-selection lists every distinct enabled layer, gradient-stop, and
  shadow color with opacity; editing recolors all matching paints live.
- **Multi-selection:** Matching stacks edit together; mismatched stacks show
  **Mixed** with **Use first**. Each panel edit or scrub commits one undo step.
- **Intentionally missing:** Radial gradients, on-canvas gradient handles,
  Offset Path / Outline Stroke, dashes, per-character styling.

## Masks & Clipping

Groups, images, paths, shapes, text, and vectors each support one layer mask,
one vector mask, and a clipping flag (paths inside a vector mask through the
vector). Every mask/clipping command is one undo step.

### Layer Masks

- **Creation:** `Reveal All`, `Hide All` (unpainted until first stroke), `From
  Selection`, and `From Transparency` (images only: moves alpha to mask, makes
  pixels opaque preserving RGB).
- **Editing target:** Adding a mask targets it; while targeted, Brush paints
  grayscale (opacity caps single-stroke movement toward gray) and Eraser paints
  white. First stroke intersecting an unpainted mask allocates it (image plane,
  or layer bounds + 64-unit margin). Selecting another layer resets target to
  content; undo/redo preserves target and mask view.
- **Live controls & Apply:** `Density` (0–100%), `Feather` (0–250 px), `Invert`,
  `Disable`, and `Apply` (images only: bakes mask/density/feather into alpha and
  removes mask).
- **Linking:** Linked masks move/scale with the layer (following Crop, Resize,
  and stroke-driven Frame growth). Unlinked masks stay pinned in document space
  and move independently when targeted; relinking resamples once. Duplicate/copy/
  paste preserve unsaved mask strokes and relative mask placement. Each copy
  keeps its own mask edits when you save and reopen the design.

### Vector Masks & Clipping

- **Vector masks:** `Reveal All`, `Hide All`, or `From Path` (consumes selected
  paths as mask shape).
- **Clipping (`Cmd/Ctrl+Alt+G`):** Clipped layers clip to the nearest unclipped
  non-artboard sibling below them (base opacity fades the group; hidden base
  hides clipped stack; base shadow stays unclipped). Releasing a base releases
  its clipped stack.
- **Canvas & UI:** Masks, clipping, density, and feather render live identically
  to export. Mask view renders the layer mask alone in grayscale. Commands
  live in layer/canvas context menus and the Properties Masks section.
- **Canvas selection:** Ordinary clicks pass through fully masked areas and
  areas outside a clipping base, including when its base is hidden. Partially
  visible artwork remains selectable. Select the layer or its mask thumbnail
  in Layers to edit hidden content directly.

## Related

- [Appearance stack decision](../decisions/appearance-stack.md)
- [Mask compositor internals](../internals/mask-compositor.md)
- [Layers & nodes](layers-and-nodes.md)

## Layer operations

- Layers offers 16 blend modes. Shift with plus or minus cycles them. Shift+Option with M, S, O or N sets Multiply, Screen, Overlay or Normal.
- On images, slash toggles Lock Alpha. Brush and fills color existing pixels while preserving transparency. Erasing and clearing leave alpha intact.
- Cmd/Ctrl-click a layer thumbnail to select its content. Add Shift to extend, Alt to subtract or both to intersect. Option-click an eye to isolate and repeat to restore.
- Drag a mask thumbnail onto another layer to move it. Option-drag copies it. An existing mask of the same kind blocks replacement.
- Cmd/Ctrl+E merges down or merges selected siblings. Shift+Cmd/Ctrl+E merges visible layers in the active frame. Add Alt to stamp a copy above the originals. Shift+Cmd/Ctrl+C copies the visible composite as PNG, cropped by any pixel selection.
- Rasterize on the layer menu converts a layer or group to pixels. Export uses Cmd/Ctrl+Alt+Shift+S.
