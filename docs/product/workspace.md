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
- The title bar holds the document menu, workspace tabs, and undo/redo.
- Tools sit on a rail at the top of the left edge; each family (Pointer and Node, the
  shapes) shares one button and shows the rest on hover.
- One column on the right holds the selection's properties as cards, with
  Layers docked beneath them at a fixed height (the smaller of 320px and 40% of
  the window). Properties scroll when they run past Layers; Layers stays put
  either way.
- With nothing selected, the column shows the document's own cards instead:
  Artboards (each one's size; a row selects it and brings it into view, plus
  Add artboard), Canvas (Snap to objects), and Fonts (the fonts the document's
  text uses, flagging any missing on this machine; hidden when there is no
  text).
- Layers collapses to its header, in place, from its title.
- Zoom controls sit in a dock at the bottom of the canvas.
- Dialogs block conflicting editor commands while open.
