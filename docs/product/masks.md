---
summary: Defines layer masks, vector masks, and clipping as editor behavior: which layers take masks, the mask edit target, mask painting, linking, apply, and how masks follow image geometry.
read_when:
  - changing mask or clipping commands, the mask edit target, or Brush and Eraser routing to a mask
  - debugging mask pixels that move, resample, or disappear after crop, resize, undo, save, or reopen
---

# Masks

Groups, images, paths, shapes, text, and vectors take one layer mask, one
vector mask, and a clipping flag. Paths inside a vector are masked through the
vector. Each mask and clipping command is one undo step.

## Layer Masks

- Reveal All and Hide All add an unpainted mask: every pixel is white or black
  until painted. From Selection reveals the selected coverage. From
  Transparency (images only) moves the image's alpha into the mask, makes the
  pixels opaque, and keeps the color that sat under clear pixels.
- Adding a mask makes it the edit target. While the active layer's mask is the
  target, Brush and Eraser paint the mask instead of pixels: the brush color's
  gray value is painted, Eraser paints white, and Opacity caps how far one
  stroke moves a pixel toward that gray. Selecting another layer returns the
  target to content for good (Photoshop remembers it per layer; Punch Press
  does not). Undo and redo keep the target and mask view. Targeting content
  leaves mask view.
- The first stroke to reach an unpainted mask allocates it: an image's full
  pixel plane, or any other layer's bounds plus a 64-unit margin. A stroke
  that never reaches the layer adds no undo step.
- Density and Feather are live settings. Invert flips painted and unpainted
  values. Disable keeps the mask but stops applying it.
- Apply (images only) bakes the mask, Density, and Feather into the image
  alpha and removes the mask. JPEGs and linked images are decoded first.
- Linked masks move with their layer. Unlinking pins the mask in the document;
  relinking folds it back into the layer, resampling once. A mask whose pixels
  cannot be decoded stays unlinked.
- With an unlinked mask targeted, dragging or nudging moves the mask alone.
- Moving, rotating, flipping, or resizing a group carries its linked masks and
  every unlinked mask inside it. The moved layer's own unlinked mask stays put.
- Resizes that change a layer's size (shape, text, image, group resize) scale
  its linked masks once. A linked mask also follows Crop, Resize, and
  stroke-driven frame growth, so painted mask pixels stay over the same image
  pixels.
- Duplicate, copy, and paste keep mask strokes that were not saved yet. A
  copy placed at an offset keeps every mask over its content, unlinked masks
  included.

## Vector Masks

- Reveal All and Hide All add an empty vector mask. From Path consumes the
  selected paths as the mask shape and deletes them.

## Clipping

- A clipped layer clips to the nearest unclipped layer below it in the same
  parent. An artboard is never a base: a layer with only an artboard or
  nothing below it cannot clip, and stops clipping when it ends up there.
  Deleting or moving a base clips its layers to the next base below.
- Duplicate keeps a clipped layer in its clip group. Paste lands on top of
  the layer stack, so a pasted clipped layer becomes a normal layer unless it
  was copied together with the layers below it.
- The clipping command releases the selection when every selected layer is
  clipped and clips it otherwise. Releasing a layer also releases the clipped
  layers above it.

## On Canvas

- Masks, clipping, and Density and Feather show live on canvas exactly as they
  export, including while a mask stroke is in progress.
- A clipped stack takes the base's alpha: it shows only where the base paints,
  the base's opacity fades the whole group, and the base's shadow is not
  clipped. A hidden base hides its clipped layers.
- Mask view shows the layer mask alone as grayscale in place of the layer.
- Clicks still hit a masked layer's full outline.

## Where The Commands Live

- The layer context menu (Layers panel and canvas) offers Add Layer Mask
  (Reveal All, Hide All, From Transparency for images), Apply (images),
  Disable, Link, Invert, and Delete for an existing mask, Add Vector Mask
  (Reveal All, Hide All, Current Path), Delete Vector Mask, and Create or
  Release Clipping Mask. Commands that do not apply are hidden.
- Current Path applies when the selection holds paths or vectors plus one
  other layer to receive them.
- The Properties Masks section appears for a layer with a mask. With both
  masks it switches between them, which also sets the edit target. It edits
  Density (0 to 100%) and Feather (0 to 250 px) and offers Invert, Apply
  (image layer masks), Disable or Enable, and Delete.
- `Cmd/Ctrl+Alt+G` toggles clipping for the selection.
- Clicking a layer's content thumbnail targets its content. A compound
  vector's row shows its compound menu there instead, so clicking its name
  targets content and leaves mask view. Other layer names keep the target.
- Loading a mask as a selection waits on selections; there is no Cmd-click
  on mask thumbnails yet.

## Related

- [Image editing](image-editing.md)
- [Layers](layers.md)
- [Punch format](../reference/punch-format.md)
