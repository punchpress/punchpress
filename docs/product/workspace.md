---
summary: Defines the PunchPress editor workspace as the combined canvas, tabs, panels, toolbars, document commands, dialogs, and platform shell.
read_when:
  - changing top-level editor layout, workspace state, panel placement, tab chrome, or document command surfaces
  - deciding whether behavior belongs to the canvas, workspace provider, panels, or platform shell
---

# Workspace

The workspace is the user's active editing environment: tabs, canvas, panels,
toolbar, dialogs, and platform shell around one active editor.

## Contract

- One workspace tab is active at a time.
- The active tab owns the visible editor state.
- Canvas, layers, properties, document commands, and export/import actions act
  on the active tab.
- Panels are clients of the editor, not independent sources of document truth.
- Platform shell behavior adds capabilities such as local files and native
  menus without redefining editor semantics.

## Layout

The editor has one layout, Studio; there is no layout picker.

- The canvas fills the workspace.
- The title bar holds the document menu, floating workspace tabs, panel
  visibility controls and Export. Drag the bottom-right percentage to zoom or click
  it to open Navigator. Drag in the overview to pan, fit all visible artwork,
  or return to 100%. Undo and Redo sit at the bottom left when space allows.
- The bottom dock keeps one button per tool family. Hover or right-click a
  grouped tool to see its variants and shortcuts. Choosing a variant makes it
  the family's current tool.
- Layers floats on the left and grows with the tree. Properties scrolls
  independently on the right. Both panels start below the title bar and
  leave room for the dock.
- With nothing selected, Canvas shows snapping and an artboard menu. A menu
  item selects its artboard and brings it into view. The plus button adds
  an artboard. Only missing fonts are listed.
- Layers collapses to its header, in place, from its title.
- Dialogs block conflicting editor commands while open.
