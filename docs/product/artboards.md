---
summary: Defines artboards as PunchPress production surfaces, export boundaries, selectable containers, and first-class layer objects.
read_when:
  - changing artboard creation, selection, resize, containment, clipping, export, or layer behavior
  - updating New File presets or deciding how content enters or leaves an artboard
  - debugging exports that include the wrong bounds, background, or child content
---

# Artboards

Artboards are the production surfaces inside the open PunchPress canvas.

## Product Contract

- A document may contain one or more artboards and loose pasteboard content.
- Artboards define production and export dimensions; the surrounding canvas has
  no fixed document size.
- Artboards are rectangular, selectable, named, lockable, visible in layers,
  and editable through the properties panel.
- Artboards may have a background color or transparent background. A
  transparent artboard shows a constant-size checkerboard on the canvas so
  light artwork stays visible; the properties panel's Color row has a
  Transparent toggle.
- Artboard width and height use explicit document-unit values.
- Users can rename, move, resize, duplicate, hide, lock, delete, align, and
  distribute artboards through the same editor command model used by other
  canvas objects.

## Containment

- An artboard is a container node.
- Save and reopen preserve stacking between artboards and loose layers, so
  overlapping artwork stays visible and clickable in the same order.
- Zooming out preserves layer order and picking across overlapping artboards
  and loose artwork. Hovering, selecting, or dragging one layer keeps the
  rest of its artboard visible.
- Nodes may live inside an artboard or directly on the pasteboard.
- Content inside an artboard is clipped to artboard bounds.
- Rotating a selection inside an artboard keeps its pivot on the canvas,
  regardless of the artboard’s position.
- Dragging reparents across artboard edges on release:
  - A layer dragged entirely outside its artboard moves onto the pasteboard,
    just above that artboard.
  - A pasteboard layer dragged entirely inside an artboard joins it, on top of
    its content.
  - A layer that straddles an edge keeps its parent, so artboard content stays
    clipped while it is only partly out.
  - "Entirely" is judged on the layer's rotated outline, the box you see, not
    its unrotated box.
  - Only direct children of an artboard or the pasteboard move; layers inside
    groups stay in their group. Nudges and resizes never reparent.
- Moving an artboard carries all children, including locked layers, without
  changing their lock state.
- Resizing an artboard changes the production surface without scaling children
  by default.
- Duplicating an artboard duplicates its child content and relative positions.
- Deleting an artboard must make child-content fate explicit: delete the
  content with the artboard or keep it by reparenting it to the pasteboard.

## Selection

- The artboard label selects and moves the artboard. Shift-click toggles
  selection. Option-drag duplicates it. Holding Shift before or during a drag
  constrains the move or copy to the dominant horizontal or vertical axis.
- Clicking empty artboard body selects the artboard.
- Dragging from empty artboard body starts marquee selection.
- Clicking visible content inside an artboard follows normal selection rules.
- A selected artboard shows its boundary and resize handles.
- Loose content and artboard content may participate in the same selection.

## Export

- Select an artboard or layers and click Export (⌥⇧⌘S), or choose Export frame
  or Export selection from the context menu. The dialog previews the result
  at the top of the left column and stays the same size when sections
  open or close. Scroll inside it
  for more settings. The footer shows output dimensions or file counts
  and the estimated total size.
- Select multiple frames to export them separately. Use Source to switch
  between individual frames, a combined selection and a batch. Check the
  frames to include and click a thumbnail to preview it.
- A frame keeps its crop and excludes loose layers. Export selection combines
  the selected layers and their children into one image in paint order,
  cropped to the bounds of their artwork and effects.
- For PNG and JPG, edit width or height in pixels or percent. The chain
  links both dimensions to the source proportions by default. Unlock it to
  stretch the output, then relink to keep the last edited dimension.
- Presets includes Original size and 1000 and 2000 px longest-edge choices.
  Save a linked size as a longest edge or percentage, or save exact pixel
  dimensions for independent resizing. Use the trash icon to remove a preset.
  The list is stored on this device.
- Transparent background omits the frame fill for PNG and SVG without
  changing the document. JPG fills transparent areas with white.
- With nothing selected, Export uses the only frame, or offers a whole
  document SVG when there is no single frame.
- Add size creates another output for each included frame or the combined
  selection. Edit the suffixes to distinguish files and check Filenames
  before saving. A longest-edge preset follows each frame’s orientation.
- Adjust JPG quality from 1 to 100. In Advanced, set PNG or JPG resolution
  in DPI, review the previewed image’s print size, and choose
  resampling and a color profile. Changing DPI leaves pixel dimensions alone.
- Filenames default to the frame name or Selection. Save multiple files in
  one folder. Existing names get a number. Browsers without a folder picker
  request individual downloads and may ask to allow multiple files.

## Intentionally Missing

- Rotated, sheared, or non-rectangular artboards.
- Per-artboard guides, grids, bleed, or drawing scale.
- Multi-format export presets owned by artboards.
