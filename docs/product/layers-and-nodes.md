---
summary: Defines the shared PunchPress node model, source kinds, empty layers, group containers, and Layers panel interaction and hierarchy rules.
read_when:
  - changing node source kinds, empty layers, grouping/ungrouping, drill-in, layer tree ordering, visibility, thumbnails, or layer context menus
  - adding a new node type or container family
---

# Layers & Nodes

## Shared Node Model & Source Kinds

Every design object on the canvas is a node with stable identity, paint-order
index, visibility, opacity, and transform. Nodes remain editable source content
until export and expose `getSourceKind` through `NodeCapabilities`:

| Source kind | Node families                                                 |
| ----------- | ------------------------------------------------------------- |
| `empty`     | New layers before their first content action (non-exporting). |
| `raster`    | `image` nodes (bitmap-backed; never pretend to be vector).    |
| `vector`    | `shape`, `path`, and `vector` nodes.                          |
| `text`      | Live `text` nodes.                                            |
| `container` | `group` nodes.                                                |
| `artboard`  | `artboard` production surfaces.                               |

- New Layer adds an empty layer at the top of the active layer’s Frame. If
  there is no visible, unlocked Frame in that path, it adds the layer at root.
  The first brush stroke inside the Frame turns the empty layer into a Raster.
- Detaching a Frame-owned Raster keeps its writable area, either the crop or
  the former Frame bounds.

## Groups

- A group is a named container of one or more child layers (including nested
  groups); removing its last child removes the group automatically.
- Group bounds equal the outer bounds of visible children and update live.
- Clicking visible grouped content selects the group; selected groups move,
  scale, and rotate as one object preserving child arrangement.
- Double-clicking a selected group drills in so clicks target visible
  descendants (passing through nested groups when clearly targeting a child);
  exiting restores normal group selection.
- Selecting a group exposes object controls and aggregate selection colors
  (descendant fills/strokes/shadows plus the group's own shadows).

## Layers Panel

- Reflects canonical paint order (top row paints in front) and stays synced with
  canvas selection and the persistent `activeLayerId` (clearing canvas selection
  hides transform chrome while keeping the active layer highlighted).
- Hover and selection span the row at every depth. Selected rows use the
  neutral pane highlight. Drop targets use the selection accent. Clicking a row’s gutter
  selects it. Indentation stops at five levels to leave room for names and
  controls. Folder arrows show which branches are open.
- Supports rename, reorder/reparent (respecting artboard/group/vector rules),
  visibility toggle, delete, expand/collapse for containers, and context menus.
- Vector parent rows expand to show editable child paths; compound vectors show
  their compound menu on the thumbnail slot (clicking the name targets content).
- Drag the right edge to resize the panel. Double-click the edge to reset it.
  View options switch between Compact, Standard and Gallery, expand or collapse the
  tree or reveal the active layer. The panel remembers width and density.
- Search matches names, types, color labels, hidden and locked layers across
  collapsed groups. Combine any matching types with visibility, lock, mask and effect filters. Results are flat and reordering resumes when cleared.
  Selecting on the canvas reveals the active row in the unfiltered tree.
- Shift-click a name to select a range of visible rows. Command/Ctrl-click a
  name to toggle individual rows. Combine both modifiers to add a range.
  Drag selected rows together to preserve stacking order and nested children.
  Pause over a collapsed folder during a drag to open it. The drag preview
  tracks the exact grab point on both axes and keeps the row’s indentation,
  artwork and label. A line shows the insertion
  depth, and a highlighted folder accepts children. Dropping below an open
  folder places the selection after its descendants. Rows stay in place
  while aiming and slide into position on release. Escape or switching away
  from the editor window cancels the move.
  Reduced motion skips pickup and landing animations.
- With a name focused, Up/Down select adjacent rows, Home/End jump to the
  first/last selectable row and Shift extends a range. Left collapses or
  moves to the parent. Right expands or enters a folder. Enter starts rename.
- Right-click selected rows to zoom to the selection, change their color
  label, lock them or change visibility. Press `Shift+2` to zoom to one or
  more selected layers. Drag down or up the eye column
  to apply the first toggle across rows in one undo step.
- Double-click the name to rename in place. The thumbnail and details stay
  visible. Blend and opacity controls stay in place, disabled when unavailable.
  Double-click the thumbnail to edit content or enter a group. Hover over
  artwork for an image-only preview. Color labels are available in the row context menu and search.
- A layer lock excludes that node and descendants from direct selection,
  editing and dragging. Visibility remains available. Alpha lock separately
  preserves transparent pixels. Drop lines indicate sibling insertion and
  an outline indicates moving inside a container.
- Artwork and mask previews use 4:5 tiles. Standard uses 28 × 35 px previews,
  44 px artwork rows and 34 px folder rows. The eye at the right edge
  toggles visibility. A connector joins each clipped layer to its base, and
  the clipped row names the base when there is space.
- **Layer controls** open beside the row when you click its sliders button
  or a mask thumbnail. The popover follows that row as you scroll and closes
  when the row leaves view, you click outside, or you press Escape. The blue
  outline marks the editing target. Choose Pixels (Content on other layers)
  for opacity, or a mask for density, inversion and visibility. Image layers
  also offer Alpha lock on Pixels. The Alpha locked label below the layer name shows
  which layers have locked transparency and lets you unlock them directly.

### Folder and visibility shortcuts

Click an open folder arrow to collapse it or a closed one to expand it.
The modifiers below change which folders follow that action. On Windows,
use Ctrl for Command and Alt for Option.

| Gesture                       | Result                                                              |
| ----------------------------- | ------------------------------------------------------------------- |
| Command-click an outer arrow  | Toggle all top-level containers, preserving nested expansion        |
| Command-click a nested arrow  | Collapse the top level without changing nested expansion            |
| Option-click an arrow         | Expand or collapse that branch, including nested containers         |
| Command-Option-click an arrow | Expand or collapse every container at every level                   |
| Option-click an eye           | Show just that layer or group and its ancestors across the document |
| Repeat on the same eye        | Restore prior visibility unless visibility was changed manually     |

A soloed group keeps its children's own visibility settings. Option-click a
different eye to switch targets without losing the original visibility.

### Mask & clipping gestures

Thumbnails redraw when idle so painting never stalls.

| Gesture                         | Action                                                  |
| ------------------------------- | ------------------------------------------------------- |
| Click content thumbnail         | Select layer and target content                         |
| Click mask thumbnail            | Target the mask and open its controls beside the row    |
| Shift-click mask thumbnail      | Disable or enable mask (red X when disabled)            |
| Alt-click layer mask thumbnail  | Toggle mask-only grayscale view                         |
| Click chain in layer controls   | Link or unlink mask                                     |
| Alt-click boundary between rows | Clip or release upper row (nested above its named base) |

## Related

- [Artboards](artboards.md)
- [Appearance & masks](appearance-and-masks.md)
- [Editor API & node capabilities](../reference/editor-api.md)
