---
summary: Defines Studio workspace layout, workspace tabs, Scratchpad autosave, native designs, SVG and folder documents, recent documents, and Electron desktop shell UX including auto-updates and MCP agent setup.
read_when:
  - changing workspace layout, tabs, Scratchpad autosave, New/Open/Save/Close prompts, recent documents, or desktop shell features
  - changing desktop auto-update UI, `punchpress://open` links, or Settings › Agents MCP setup
---

# Documents, Workspace & Desktop

## Desktop menu bar

| Menu       | What you can do                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| PunchPress | Open Settings or check for updates.                                                                                  |
| File       | Create, open, reopen, close, save, import, export, or send artwork to a configured destination.                      |
| Edit       | Undo, redo, use the clipboard, copy merged artwork, fill, transform pixels, or swap and reset paint colors.          |
| Image      | Adjust brightness, contrast, hue, saturation, and levels or crop artwork.                                            |
| Layer      | Create layers and artboards, duplicate, group, arrange, label, blend, mask, rasterize, and merge.                    |
| Object     | Flip artwork, convert shapes to paths, edit curves and compound paths, and set fill rules and stroke ends and joins. |
| Type       | Edit text, choose a font size, reset tracking, or change the warp.                                                   |
| Select     | Make, modify, save, or load pixel selections, toggle Quick Mask, or deselect layers.                                 |
| Tools      | Switch tools and choose shape, marquee, and lasso variants.                                                          |
| View       | Zoom the canvas, toggle snapping, show resolved comments, or enter full screen.                                      |
| Window     | Show Layers, Properties, Navigator, or available Assets and switch between Home, Scratchpad, and documents.          |
| Help       | Search commands, look up keyboard shortcuts, or open diagnostics.                                                    |

**View → Zoom** offers zoom in and out, actual size, fit all, fit the active Frame,
and **Zoom to Layer** (Shift+2). With multiple layers selected, the same command
reads **Zoom to Selection**. Window → Navigator toggles the overview.

## Studio Workspace & Tabs

PunchPress has one layout (Studio): full-bleed canvas, top title bar (document
menu, active title and file thumbnails, panel toggles, Export), floating collapsible Layers on
the left, scrolling Properties on the right, bottom tool dock (grouped variants
on hover/right-click), bottom-left Undo/Redo, and a standalone bottom-right Navigator.
With nothing selected, Canvas shows snapping, artboard switcher/add, and missing
fonts only. Open dialogs block conflicting editor commands.

The grid and artwork extend beneath the title bar. In the editor, only the
controls cover the canvas. The Punch Press menu button and tabs match the Layers panel.
Home fades artwork behind the bar with Riso grain. Empty space across the
full bar drags the desktop window, including both sides of Search.

- **Open documents:** Open files stay in opening order. Selecting a thumbnail
  expands it in place to show the filename and collapses the previous tab.
  The active thumbnail stays visible as you edit. Hover or focus a collapsed
  tab for its name, or use the corner close control. Blank files show
  initials. Home keeps all open files available as thumbnails.
  Ctrl+Tab and Ctrl+Shift+Tab cycle documents in opening order. Cmd/Ctrl+W
  closes the active file with the same unsaved prompt as the close button.
  Closing selects the file to the left, then the right if there is no file
  to the left. Closing the last file returns to Home or the open room.
  Settings → Shortcuts lists the [tab shortcuts](../reference/keyboard-shortcuts.md#document-tabs).
- **Home:** Studio launches on the Light Table unless opening a room or document.
  Search recent designs with /, scroll vertically or jump by date on the side
  ruler. View options adjust thumbnail size and Tidy up aligns the artwork.
  New File, Open and Scratchpad are available in the floating toolbar.
  Choose Home from the Punch Press menu to return without closing files.
- **Scratchpad:** A persistent canvas available from Home and the Punch Press menu.
  On first access, the saved artwork opens with visible artboards and loose artwork
  fitted between the panels before the first canvas paint. An empty Scratchpad
  opens at 100%. Switching tabs preserves each tab’s pan and zoom.
  Scratchpad autosaves locally after a brief quiet pause (waiting for
  active gestures to commit; flushing immediately on tab switch). Excluded from
  Save, Save As, Recent Documents, and unsaved-change prompts.
- **New File:** The preset dropdown includes print, social and digital formats,
  Custom Size and Blank Canvas. Preview one to ten artboards, swap width and
  height, and choose Transparent, White or Black. Create remembers the last
  setup locally and starts the next file with an empty name. Cancel discards
  draft changes. Blank Canvas starts a separate file without artboards.
- **File-backed tabs:** Opened via New File, Open, Open Recent, or desktop open-file events.
  Reopening the same file handle focuses its existing tab. A native save
  captures all frames and comments together. Edits made while it writes
  stay in the tab for the next save. Saves to the same tab finish in request
  order. After Save As, the next save goes to the new file. Closing or quitting
  waits for pending writes and checks again for unsaved changes, which show
  a dot and prompt Save / Discard / Cancel.
- **Documents:** New files save as a portable `.design` document. Save As can
  convert an existing document. Open, drag and drop, and Open Recent restore
  the canvas including loose artwork. The first frame becomes the cover and
  keeps that role across reordering. Choose **Set as Thumbnail** on a frame to
  change it. Deleting the cover selects the first remaining frame. Blank
  canvases can be saved without a cover. Save preserves the existing format
  for dual-layer editable `.svg` files or plain-folder
  workspaces (`punchpress.json`, `<frame>.svg`, `assets/`, `fonts/`). Opening a
  PNG/JPG creates an untitled transparent artboard sized to the image with no
  undo history; saving writes an editable document without overwriting the
  source image (PNG/JPG opens stay out of Recent Documents).
- **Recent documents:** Track file-backed documents only, deduplicated by file
  identity, routing browser and desktop surfaces through the same active-tab
  model. Home keeps up to 2,000 paths or browser handles with names and dates,
  ordered by last use. The Open Recent menu shows the first ten. Near-visible
  previews use the embedded cover PNG for designs and are generated in memory from readable SVGs up to 32 MiB (the first
  SVG in a desktop folder). An unavailable preview uses a file placeholder.
  Clearing recent documents removes the whole history without deleting files.

## Desktop Shell (Electron)

Desktop extends the web editor with native macOS capabilities without redefining
document semantics:

- Native menus (`File`, `Edit`, `Object › Flip Horizontal/Vertical`,
  `View › Snap`, vector commands) route to the active tab.
- Open With supports `.design`, SVG and PNG/JPG; `punchpress://open?url=<url>[&name=<name>]`
  downloads HTTPS (or localhost HTTP) PNG/JPG into a new image document.
- **Auto-updates:** Packaged builds check and download in the background.
  A blue dot on the PunchPress logo means an update is ready. The logo menu’s
  **What’s new** row shows the installed version until **Update ready** replaces
  it with the downloaded version. Open it to read that release’s notes. **Later**
  clears the badge and leaves the update in the menu for installation on quit.
  **Restart now** follows the usual save prompts. The native **Check for Updates**
  command opens the same dialog for progress, results and retry. During a
  download, the bar and percentage follow the reported progress. Background
  updates never open a dialog or move tabs or Export.
- **Settings › Agents (MCP):** Connects local coding agents (Claude Code, Codex,
  Cursor, OpenCode, Antigravity, Copilot CLI, VS Code) to the desktop local MCP
  server (`http://127.0.0.1:29981/mcp`, or `PUNCHPRESS_MCP_PORT`). Writes only
  the `punchpress` entry atomically (preserving comments/other servers and
  backing up the last 5 configs to `agent-config-backups/`); refuses unparseable
  configs and shows copyable snippets. `bun run --cwd apps/desktop build:mcpb`
  packages `punchpress.mcpb` for Claude Desktop. Agents can create styled text
  (up to 4 shadows/extrusions + outline), place inline SVG groups (strict
  rejection of import issues/text/images), and preview alternate screenshot
  backgrounds without mutating document state or history.
- **Agent documents (MCP):** An agent can create a `.design` file at a path or
  open an existing one, and save it. Its document gets its own tab, and it
  keeps working there when you switch tabs. The tab opens behind the document
  you are in, or in front if you are on Home. Creating never replaces a file.
  A file you already have open is shared, and an agent's save writes your
  unsaved changes in it too. If you close the tab, the agent stops with an error
  instead of moving to another document. An agent that opened nothing works in
  the document you are looking at. Agents can also place a PNG or JPEG from a
  local path, up to 64 MB.
- **Design variations (MCP):** Desktop agents can use `preview_fonts` to see
  one line of text in up to 24 installed faces on a labeled PNG. Missing glyphs
  and unavailable fonts are flagged. No preview layers appear in the document.
  `duplicate_frame` copies an artboard with its layer order, styling and image
  assets intact. The result maps each original layer ID to its editable copy.
  Agents can also duplicate frames inside an atomic `edit` batch.

## Settings

Open Settings from the main menu or press Cmd+, on macOS or Ctrl+, on
Windows and Linux. The two-pane preferences window keeps a fixed size when
switching sections. Close returns to Home or the same editor selection and
zoom. Settings reopens the last available section on this device. On narrow
windows it fills the window and uses a section picker.

- Press / to search sections and settings. Cmd/Ctrl+F focuses the tool filter in Shortcuts
  or the sidebar search elsewhere. Arrow keys navigate matches and Enter
  opens the section or focuses the control and briefly highlights its label. Escape clears a
  focused search before closing.
- Appearance previews the open document thumbnail, or a sample on Home
  and empty canvases. Hover or keyboard-focus a swatch to preview a
  selection color. Click to apply it. Choose Miniature or Pixel art for the
  Navigator. Appearance changes apply immediately on this device. Reset
  individual changes or restore System, Blue, Miniature and muted sounds
  with Reset to defaults.
- Shortcuts lists canvas tools by group. Search by tool name or key,
  or choose Press keys and type a combination to find exact matches.
- Size presets manages the same longest edge, dimensions and percentage
  presets available when exporting a frame or selection. Add or edit a
  preset in the same pane. Deletion requires confirmation.
- Send To and Agents are desktop sections. Choose Edit, Manage or Set up
  to open the item in the same pane. Back and Escape return to the list.
  Save keeps destination edits and Cancel abandons them. Navigating away
  from unsaved changes prompts before discarding them.
  Connected agents show current connections and configuration in place of
  setup instructions.
- Diagnostics copies a report with app, font and display details. Include document
  contents adds the complete editor dump, including artwork and text, until
  you uncheck it or leave Diagnostics. View JSON previews the exact report and exposes Refresh.

## Related

- [Punch format](../reference/punch-format.md)
- [Document, clipboard & export internals](../internals/document-and-export.md)
- [React bindings, workspace & platform internals](../internals/react-and-platform.md)

## Send To

In the desktop app, open Settings → Send To and add a folder or command.
Right-click one or more frames and pick a destination under Send To.

- **Design file** sends the whole editable canvas, including unselected frames,
  loose artwork, images and fonts. Only selected frames have publishable artwork.
  Use this option only with destinations trusted to receive the full source.
- **Export preset** sends only the selected frames as separate files.
  Customer proof makes a 1,000 px longest-edge JPG at 90% quality.
  Print artwork makes a transparent native-size PNG. Vector artwork makes an SVG.
