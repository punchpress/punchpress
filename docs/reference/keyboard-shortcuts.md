---
summary: Lists PunchPress keyboard shortcuts, active-tab document commands, and Electron native menu command bridges.
read_when:
  - changing keyboard shortcut handling, document command routing, or Electron native menu commands
  - checking whether a shortcut or menu command conflict belongs at the tool, document, or browser boundary
---

# Keyboard Shortcuts

## Tools

| Shortcut | Action                        |
| -------- | ----------------------------- |
| `v`      | Pointer tool                  |
| `a`      | Node tool                     |
| `p`      | Pen tool                      |
| `t`      | Text tool                     |
| `h`      | Hand tool                     |
| `b`      | Brush tool                    |
| `e`      | Eraser tool                   |
| `c`      | Comment tool                  |
| `m`      | Marquee tool                  |
| `l`      | Lasso tool                    |
| `w`      | Quick Selection tool          |
| `r`      | Shape tool, polygon           |
| `o`      | Shape tool, ellipse           |
| `s`      | Shape tool, star              |
| Space    | Temporary hand-pan while held |

Tool shortcuts do not fire with Meta, Ctrl, or Alt.

With Marquee, Lasso, Quick Selection or Magic Wand active, Shift and the
tool's letter switches to the next variant. Magic Wand shares `w`.

## Navigation

| Shortcut          | Action                          |
| ----------------- | ------------------------------- |
| `Shift+0`         | Actual size (100%)              |
| `Shift+1`         | Fit all visible artwork         |
| `Shift+2`         | Zoom to layer or selection      |
| `Shift+3`         | Fit the active layer’s Frame    |
| `=` / `-`         | Next larger / smaller zoom stop |
| Middle mouse drag | Pan without switching tools     |

## Pixels and painting

| Shortcut                  | Action                                                               |
| ------------------------- | -------------------------------------------------------------------- |
| Cmd/Ctrl+A                | Select text in the focused field, otherwise all pixels on the plane. |
| Cmd/Ctrl+D                | Deselect pixels                                                      |
| Cmd/Ctrl+Shift+D          | Reselect pixels                                                      |
| Cmd/Ctrl+Shift+I          | Invert the pixel selection                                           |
| Q                         | Toggle Quick Mask                                                    |
| V, drag inside selection  | Move selected pixels. Hold Option/Alt to duplicate onto a new layer. |
| Cmd/Ctrl+T                | Free Transform on selected pixels in the desktop app                 |
| Cmd/Ctrl+Option/Alt+T     | Free Transform in browsers that reserve Cmd/Ctrl+T for tabs          |
| Shift / Option or Alt     | Toggle proportional corner scaling / scale around the origin         |
| Cmd/Ctrl + corner         | Distort. Add Shift and Option/Alt for perspective.                   |
| Drag outside / Shift      | Rotate / snap to 15°                                                 |
| Enter / Escape            | Apply / cancel a transform or adjustment outside a field             |
| Cmd/Ctrl+C, X, V          | Copy, cut and paste a selection as transparent PNG                   |
| Shift+click               | Draw from the previous Brush or Eraser endpoint                      |
| Hold Option/Alt and click | Sample color with Brush, Eraser or Paint Bucket                      |
| X / D                     | Swap foreground and background / reset to black and white            |
| G                         | Paint Bucket                                                         |
| `[` / `]`                 | Smaller / larger tip with Brush, Eraser or Quick Selection           |

## Document

| Shortcut               | Action  |
| ---------------------- | ------- |
| `Cmd/Ctrl+N`           | New     |
| `Cmd/Ctrl+O`           | Open    |
| `Cmd/Ctrl+S`           | Save    |
| `Cmd/Ctrl+Shift+S`     | Save As |
| `Cmd/Ctrl+Alt+Shift+S` | Export  |

## Document tabs

| Shortcut                           | Action                                                      |
| ---------------------------------- | ----------------------------------------------------------- |
| Cmd/Ctrl+W                         | Close the active file. Unsaved files prompt before closing. |
| Ctrl+Tab or Cmd/Ctrl+Shift+]       | Next document                                               |
| Ctrl+Shift+Tab or Cmd/Ctrl+Shift+[ | Previous document                                           |
| Cmd/Ctrl+1 through 8               | Go to that document in opening order                        |
| Cmd/Ctrl+9                         | Go to the last document                                     |

Cycling wraps at either end. From Home or Scratchpad, next starts at the
first document and previous starts at the last. Tab shortcuts leave focused
fields, menus and dialogs alone. Browsers can reserve these keys for their
own tabs. All shortcuts are available in the desktop app.

## Layers

| Shortcut                                 | Action                                                                            |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| Cmd/Ctrl+E                               | Merge Down or Merge Layers                                                        |
| Cmd/Ctrl+Shift+E                         | Merge Visible                                                                     |
| Cmd/Ctrl+Alt+Shift+E                     | Stamp Visible                                                                     |
| Cmd/Ctrl+Shift+C                         | Copy Merged                                                                       |
| Cmd/Ctrl+J                               | Layer via Copy with selected pixels, otherwise duplicate the selected layers      |
| Cmd/Ctrl+Shift+J                         | Layer via Cut with selected pixels                                                |
| `[` / `]`                                | Send to back / bring to front, unless the active tool uses them for tip size      |
| Shift+H / Shift+V                        | Flip the selection horizontally / vertically                                      |
| /                                        | Lock transparent pixels                                                           |
| Shift + plus or minus                    | Next or previous blend mode                                                       |
| Shift+Alt + N/K/M/B/G/S/D/O              | Normal, Darken, Multiply, Color Burn, Lighten, Screen, Color Dodge, Overlay       |
| Shift+Alt + F/H/E/X/U/T/C/Y              | Soft Light, Hard Light, Difference, Exclusion, Hue, Saturation, Color, Luminosity |
| Alt-click visibility                     | Isolate or restore                                                                |
| Cmd/Ctrl-click content or mask thumbnail | Load selection. Shift adds, Alt subtracts, both intersect.                        |
| Drag or Alt-drag mask thumbnail          | Move or copy mask                                                                 |

## Font search

| Shortcut   | Action                                          |
| ---------- | ----------------------------------------------- |
| ↑ / ↓      | Audition the previous or next row               |
| ← / →      | Move across a row during keyboard audition      |
| Hold Space | Check the original during an audition           |
| Enter      | Apply the face, or select the target in Replace |
| Esc        | Close controls or family styles, then cancel    |

## Editing

In text fields, including Home search and inline canvas text, Select All,
Undo and Redo act on text. Artwork commands such as Flip, Merge and Snap
stay inactive while a field, menu or dialog has focus. In Fill, Stroke and
effect settings, Undo and Redo still edit the artwork when focus is outside
a text field. Escape dismisses the settings or effect picker and keeps the
selection. Cmd/Ctrl+K opens the command menu from the editor and closes
it when open. Space activates dialog buttons without starting a canvas pan.

| Shortcut                           | Action                                                                                   |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `Cmd/Ctrl+Z`                       | Undo                                                                                     |
| `Cmd/Ctrl+Y` or `Cmd/Ctrl+Shift+Z` | Redo                                                                                     |
| `Cmd/Ctrl+Shift+N`                 | New layer                                                                                |
| `Cmd/Ctrl+Shift+;`                 | Toggle snapping                                                                          |
| `Cmd/Ctrl+G`                       | Group                                                                                    |
| `Cmd/Ctrl+Shift+G`                 | Ungroup                                                                                  |
| `Cmd/Ctrl+Alt+G`                   | Create or release clipping mask (also Layer menu on desktop)                             |
| `Delete` / `Backspace`             | Delete selection or selected path points, depending on active mode                       |
| `Esc`                              | Clear inner edit selection, exit tool/session, or return to Pointer depending on context |
| `Enter`                            | Commit supported editing sessions                                                        |

Performance HUD shortcuts live with the performance provider and should avoid
conflicting with editor text input.

| Shortcut           | Action                 |
| ------------------ | ---------------------- |
| `Cmd/Ctrl+Shift+P` | Toggle Performance HUD |

## Document & Desktop Menu Commands

Document commands target the active workspace tab; modals block conflicting
commands, dirty file-backed tabs prompt before close, and Scratchpad is
excluded from file-save prompts. Browser controls and Electron native menus
route through the same app command path.

| Command       | Shortcut               | Scope                                                     |
| ------------- | ---------------------- | --------------------------------------------------------- |
| `new`         | `Cmd/Ctrl+N`           | Create a file-backed tab via New File dialog.             |
| `open`        | `Cmd/Ctrl+O`           | Open or focus a `.design`, SVG, PNG or JPG file.          |
| `open-folder` | menu                   | Open a plain-folder workspace.                            |
| `save`        | `Cmd/Ctrl+S`           | Save active file-backed tab.                              |
| `save-as`     | `Cmd/Ctrl+Shift+S`     | Save active file-backed tab to a chosen path.             |
| `export`      | `Cmd/Ctrl+Alt+Shift+S` | Open the Export dialog for the selected Frames or layers. |
| `save-folder` | menu                   | Save active file-backed tab as a plain-folder workspace.  |
| `import-svg`  | menu                   | Import SVG into active tab.                               |

### Electron Editor Command Bridge

The [desktop menu inventory](../product/documents-and-workspace.md#desktop-menu-bar)
lists commands by menu. The active renderer publishes the workspace and editor
state. Home clears the editor portion so commands cannot target a background tab.
Printable tool and zoom shortcuts stay with the editor so text fields can type
the same characters.

| Type                          | Actions                                                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `action`                      | Canvas navigation, layer operations, masks, paint colors, text editing and resolved comments                                        |
| `choice`                      | Blend mode, layer color label, font size and text warp                                                                              |
| `view`, `panel`, `tool`       | Snapping, panel visibility and tool variants                                                                                        |
| `workspace`, `tab`, `send-to` | Dialogs, document switching and closing, export destinations                                                                        |
| `pixel-selection`             | Select, Edit and Image commands                                                                                                     |
| `edit`                        | `select-all`                                                                                                                        |
| `history`                     | `undo`, `redo`                                                                                                                      |
| `selection`                   | `delete-selected`, flips, clipping, `merge-curves`, `separate-curves`, `join-curves`, `make-compound-path`, `release-compound-path` |
| `vector-compound-operation`   | `unite`, `subtract`, `intersect`, `exclude`                                                                                         |
| `selection-property`          | `fillRule`, `strokeLineCap`, `strokeLineJoin`                                                                                       |

- `merge-curves` combines compatible selected curves into one multi-contour result (confirms first when styles differ); `separate-curves` splits multi-contour paths; `join-curves` connects eligible open endpoints.
