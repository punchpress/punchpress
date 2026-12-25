# Changelog

All notable changes to this project will be documented in this file.

## v0.31.1 - 2026-12-25

- Zoom out on a file with lots of artboards and every layer stays visible.
  Vector shapes used to vanish until you moved the mouse over their artboard.
- Artwork stays sharp when you zoom out. Text and images looked pixelated on
  every artboard except the one under your mouse.
- Drop shadows no longer disappear below 20% zoom.

## v0.31.0 - 2026-12-25

- Agents you connect, such as Claude, can start their own .design file, open
  one from your Mac and save it. Before, they could only work in the document
  you had open.
- An agent's file opens in its own tab, and the agent stays there when you
  switch tabs. Creating a file never replaces one you already have.
- If an agent opens a file you already have open, you share that tab. When the
  agent saves, your unsaved changes in that file are saved too.
- Agents can place a PNG or JPEG straight from a folder on your Mac, up to
  64 MB.

## v0.30.0 - 2026-12-24

- Select an image and choose Analyze in Properties to see how much of the
  canvas the artwork covers, how many pixels are partly see-through, and how
  many separate pieces it has. Open Inspector to zoom in and check single
  pixels.
- Ask an agent you connected, such as Claude, to vectorize an image on your
  canvas. The paths land in the same spot, and the original stays below as a
  hidden layer.
- One API key now covers every image tool. Settings → Vectorizer is now
  Settings → Image tools, and the key you already saved keeps working.
- The selection toolbar shows up in every file tab, starting with your first
  selection, and stays put when you resize the window.
- Pick a color format with the mouse without the color picker closing. The
  outline stays visible while you edit points in a combined or extruded shape.

## v0.29.0 - 2026-12-24

- Vectorize now starts with Print in Auto mode. PunchPress turns shading into flat colors, shadows, bands or dots to suit each area.
- Open Finish to keep gradients with Preserve, draw highlights and shadows with Illustrated, or simplify each shaded area to one color with Solid.
- Choose Halftone to adjust dot spacing and angle. Drag spacing all the way left to return to Auto.

## v0.28.0 - 2026-12-20

- Open View → Zoom to fit your artwork, selection or active Frame. Right-click a layer to see the Zoom to Layer shortcut, Shift+2.
- Use the new Layer menu to group, arrange, mask and merge layers. Choose a font size or warp text from Type, and switch tools from Tools.
- Open Window to switch documents or show and hide Layers, Properties and Navigator.
- Find a command or look up a keyboard shortcut in Help.

## v0.27.0 - 2026-12-20

- The Navigator now shows your artwork in color. Open Settings → Appearance → Navigator to preview Miniature or Pixel art. PunchPress remembers your choice on this device.
- Drag the viewport to any corner of the Navigator and the entire outline stays visible.

## v0.26.0 - 2026-12-20

- The Navigator replaces the zoom controls in the bottom-right corner. Drag the outlined rectangle to pan or click anywhere on the map to jump there.
- Press Shift+1 to fit all artwork, Shift+2 to fit your selection or Shift+3 to fit the active Frame. The view glides into place. Press Shift+0 for actual size.
- Drag with the middle mouse button to pan without switching tools. Pinch to zoom around the pointer, or use = and - to zoom in steps.
- Fine brush strokes stay visible after you lift the brush and reopen the document. Brush and Eraser respect the crop on layers inside a Frame.
- Undo and Redo keep your Brush or Eraser active so you can keep painting.

## v0.25.0 - 2026-12-17

- Turn an image into editable vector paths from **Properties → Vectorize**. Compare the original and trace side by side, recolor individual inks and apply the result in one undoable step.
- Save your API key in **Settings → Vectorizer**. **Trace image** sends the visible crop to PunchPress for processing. Recoloring happens on your Mac, and the original image stays in the document as a hidden layer.

## v0.24.3 - 2026-12-17

- Zoomed-out overview panning and pinch-zoom on large multi-artboard canvases (up to 100 artboards and 10,000 layers) now paint resting artboards from a cached 2D surface, running up to 16x faster in overview and up to 9x faster during pinch-zoom while keeping picking, layer stacking, crops, paint and Undo in sync.
- Small selections stay draggable from their center at low zoom, Option-dragging an artboard label constrains cleanly and carries locked children on drop, and boolean actions on Shift-selected layer ranges count each vector shape once.
- Duplicating, Option-dragging and pasting raster layers preserve your painted edits as independent copies, live group resizes keep raster crispness and saved bounds intact, and interrupted or empty brush strokes cancel without consuming Undo steps.
- Artboard and pasteboard stacking order now survives save and reopen, and Undo or Redo shortcuts keep your selection intact when triggered from fill, stroke or effect popovers.

## v0.24.2 - 2026-12-17

- Panning, dragging and snapping on large multi-artboard canvases (50 artboards and 2,500+ layers) is dramatically faster, loading over 2x faster with 10x fewer live canvas nodes, up to 14x faster panning, up to 23x faster dragging and up to 5x faster zoomed-out overview panning.
- Pen and Node edits keep curve geometry intact and nudge anchors along canvas axes without shifting untouched points, while compound shapes preserve layer order, rotation pivots and cutout picking.
- Selecting and formatting text stays aligned with visible characters, duplicated masked layers save independent mask edits and SVG imports preserve mixed-case paint and style keywords.
- Rapid saves now finish in order so closing a document keeps your latest changes, editor shortcuts and paste stay paused while dialogs are open and collaborative rooms preserve peer edits through Undo, Redo and reconnects.

## v0.24.1 - 2026-12-16

- Switching between multi-layer selections with many colors in Properties is up to 1.7x faster, opening color pickers and fill, stroke or effect settings on demand instead of building every popup ahead of time.
- Importing large 2,000-path SVGs runs up to 1.6x faster, and dense imported SVG groups now stay collapsed in Layers so the list stays clean.
- Saving large multi-frame designs runs up to 2.9x faster when writing editable frames, and re-saving an unchanged .design file completes in about 1 ms instead of 170 ms.
- Working with large 600-layer canvases and Layers lists feels noticeably snappier, with up to 2.7x faster canvas mounts, 11.7x faster Layers scrolling at 60 FPS and 3.8x faster layer drags.

## v0.24.0 - 2026-12-16

- Press Control-Tab to switch documents, ⌘1 through ⌘8 to jump to a tab, or ⌘9 to go to the last one. Find all the tab shortcuts in Settings → Shortcuts.
- Press ⌘W to close the current tab. PunchPress asks before closing unsaved work and keeps a neighboring document in view.
- Select All, Undo and Redo now work in text fields, including Home search. Typing a capital H or V no longer flips your artwork.
- Click through masked or clipped areas to select what’s visible underneath. Hidden layers no longer affect a group’s resize handles or rotation center.
- Switching apps during a drag cancels the move and restores your layer selection.

## v0.23.1 - 2026-12-16

- Drag a layer by its thumbnail or name and it stays under your pointer. The drop line shows where it will land, even below an open folder.
- Selected layers now have a soft gray highlight. Double-click a name to edit it in place without shifting the rows around it.
- Switch tabs, browse fonts and save large designs faster. Saving a .design file now reuses unchanged artwork.

## v0.23.0 - 2026-12-16

- Resize the Layers panel and choose Compact, Standard or Gallery previews. Search inside closed folders and filter by layer type, visibility, lock, effects or masks.
- Shift-click layer names to select a range or ⌘-click to pick individual layers. Drag them together, lock them or give them a color label.
- Drag down the eye column to hide or show several layers in one stroke. Option-click an eye to isolate a layer or folder, then repeat to restore the previous view.
- Hold ⌘ and Option while clicking a folder arrow to expand or collapse every folder. Use the arrow keys to navigate and press Return to rename a layer.
- Recent files open faster. Nudging a group that contains an empty layer no longer prevents you from saving.

## v0.22.0 - 2026-12-16

- Open Font and choose one, two or three columns beside search. The sheet starts with two and remembers your choice, even when you change the text or preview size.
- Click a family’s style count, then pick a letter to compare it across weights and italics. Press Escape to return to the same spot in your search.
- Collections, Styles, Preview, Glyphs and Replace are now right below search. Hover over a font and click its folder to start a collection.

## v0.21.0 - 2026-12-16

- Press ⌘, to open Settings. Search for a preference to jump straight to it. Settings remembers your last section.
- Preview selection colors on your artwork in Appearance. Reset one preference or restore all appearance defaults.
- Choose Press keys in Shortcuts and type a shortcut to see which tool uses it.
- Edit saved export sizes in Size presets. In Send To, choose a folder or command and what to send.
- Copy a report from Diagnostics. Your artwork and text stay out of the report unless you choose Include document contents.

## v0.20.0 - 2026-12-16

- ⌘E now merges selected layers or merges the active layer down. Use ⌥⇧⌘S to export.
- Open Font to compare your lettering across typefaces. Arrow through the previews on the canvas, save favorites in collections, or open Glyphs to try alternate letterforms.
- Choose from 16 blend modes in Layers. Press / to lock transparent pixels, or Option-drag a mask to copy it to another layer.
- Select part of an image and press ⌘T to move, resize, rotate or distort it. Use Levels to adjust just the selected area.
- Select several frames and use Send To to share them together in one editable .design file.

## v0.19.0 - 2026-12-15

- New canvases save as .design files. Keep frames, editable layers, loose artwork, images and fonts together in one file.
- Open an existing SVG or project folder and choose Save As to make a .design copy.
- Right-click a frame and choose Set as Thumbnail to change the artwork shown on Home and in Finder. The first frame is the default.
- On Mac, double-click a .design file to open it in PunchPress or press the space bar in Finder to preview its cover.

## v0.18.1 - 2026-12-14

- Press ⌘E and click Export right away without waiting for size estimates to finish. The save or folder picker opens immediately while your files finish encoding in the background.
- Changing Resolution, switching between Pixels and Percent, editing a Suffix, or toggling frames in batch export keeps already-rendered images ready instead of re-rendering from scratch.
- Batch exports preview the selected frame and size first and fill in each filename’s size estimate as soon as it is ready.

## v0.18.0 - 2026-12-14

- Select layers and press ⌘E to export them together as one tightly cropped image, even without a frame.
- Set the width or height in pixels or percent. Save a preset like 1000 px on the longest edge and reuse it on landscape or portrait artwork.
- Select several frames and use Add size to export each at multiple sizes. Click any filename to preview it before saving the batch to one folder.
- Check Transparent to leave the frame background out of a PNG or SVG while keeping it on the canvas.
- Adjust JPG quality and see the estimated file size. Open Advanced to set print resolution, resampling and color profile.

## v0.17.0 - 2026-12-14

- Ask your connected AI agent to preview a name or phrase in up to 24 fonts side by side. Each sample is labeled, and your canvas stays untouched.
- Ask your agent to try a variation on a copy of an artboard. The copy keeps your layers, images and styling so you can edit it independently.

## v0.16.0 - 2026-12-14

- Open files now appear as thumbnails. Click one to reveal its name and switch to that design. Your tabs stay in the order you opened them.
- Thumbnails update as you edit, even before you save.
- Click the Punch Press logo in the top left to return Home or open Scratchpad.

## v0.15.1 - 2026-12-14

- Your artwork now reaches the top of the editor. Only the tabs and controls cover the canvas.
- On Home, recent designs fade into a grain texture as you scroll past the search field.
- Drag the window from the empty space on either side of Search.

## v0.15.0 - 2026-12-14

- PunchPress opens on the Light Table. Press / to search recent designs or drag the date ruler on the right to browse older work.
- Choose New File to preview up to ten artboards, set a background or start with a blank canvas. PunchPress remembers your last setup.
- Scratchpad still saves your work automatically. Open it from Home to see your artwork fitted between the panels from the first frame.

## v0.14.2 - 2026-12-14

- A rounded blue bar now shows download progress when you check for updates. It fills smoothly unless Reduce Motion is on.
- The update and What’s new dialogs no longer show a gray strip behind the buttons.

## v0.14.1 - 2026-12-14

- A halo of colorful squares shows which artboards an agent is working on. The squares stay outside your artwork and disappear when the agent finishes.
- Follow an agent’s cursor as it glides between layers and turns to point where it’s going. Other people’s cursors move more smoothly, too.
- Turn on Reduce Motion in macOS to keep the halo still and skip cursor animations.

## v0.14.0 - 2026-12-14

- A blue dot on the PunchPress logo replaces the restart prompt. Your tabs and the Export button stay put.
- Click the logo to read what’s new. You can restart right away or keep working and let the update install when you quit.

## v0.13.5 - 2026-12-14

### Fixed

- Resizing an image on an artboard now keeps the full artwork at the size and position shown during the drag. Releasing the mouse no longer makes the image flash or appear cropped.

## v0.13.4 - 2026-12-12

### Fixed

- Fixed floating panel interactions (such as Option/Alt-clicking layer rows) being intercepted by canvas marquee selection.
- Fixed single-segment open vector path handling and improved vector path cleanup reliability.
- Fixed macOS desktop application menu roles.
- Improved error handling and stability across font loading, interface audio, desktop updates, and sync.

## v0.13.3 - 2026-12-12

### Changed

- Removed unused dependencies and redundant icon packages for a smaller app bundle and faster installs.

### Fixed

- Fixed unhandled async operations and incomplete state handling across the editor and desktop app for improved stability and reliability.

## v0.13.2 - 2026-12-11

### Changed

- PunchPress now uses a Liquid Glass app icon on supported Macs. The star is cut out of the four colored shapes so the background shows through in light and dark appearances.

## v0.13.1 - 2026-12-11

### Changed

- PunchPress has a new four-color logo and matching Mac icon.
- Click the zoom percentage to open Navigator, where you can pan across the artwork, fit it to the canvas or reset to 100%. Drag the percentage to zoom directly. Undo and Redo sit at the bottom left when space allows, leaving more room for document tabs.
- With nothing selected, the inspector shows snapping and a compact artboard menu. It lists only missing fonts.
- Selected layers use a neutral highlight with more separation from the Layers heading.

### Fixed

- The tool dock now fits its contents when the window is narrow, with matching heights and rounded corners across the bottom controls.

## v0.13.0 - 2026-12-11

### Added

- Preview shadows, glows and layered effects before applying them. Give lettering editable vector depth with extrusion that follows warped text.
- Turn on interface sounds in Settings › Appearance. Slider ticks rise in pitch as you drag faster.
- Use MCP to place editable SVG artwork, inspect compact layer summaries, edit effects and preview screenshots against different backgrounds without changing the document.

### Changed

- The workspace now has floating document tabs, compact Layers and Properties panels, and a centered bottom toolbar with grouped tools.
- New icons, coordinated dialogs and smaller notifications keep more of the canvas visible while you work.

## v0.12.0 - 2026-12-11

### Added

- Open and save multi-frame designs as plain-folder workspaces (Open Folder... and Save as Folder...), storing one standalone `.svg` per Frame alongside shared assets and comments.
- Automatically load project-local `.otf` and `.ttf` fonts from a `fonts/` directory next to an opened `.svg` file or workspace folder before falling back to system fonts.
- Open multiple `.svg`, `.png`, or `.jpg` files at once onto a single canvas, arranged side by side as separate frames.
- Open local files, workspace folders, or multiple paths directly via `punchpress://open?path=...` links.
- Configure custom Export Targets in Settings › Export Targets to run local scripts or CLI tools on selected frames (as SVG, PNG, or both) directly from the Frame context menu or menu bar.

### Changed

- **Breaking:** Documents now save and open as standalone editable `.svg` files instead of `.punch` ZIP archives, and legacy `.punch` files are no longer supported. Saved `.svg` files render in any browser or viewer while keeping PunchPress layers, text, warps, effects, masks, and embedded images editable, and offer recovery if another tool strips PunchPress metadata.

## v0.11.2 - 2026-12-11

### Fixed

- Drawing on a newly created layer now starts immediately without a lag spike before the stroke appears.
- Background scratchpad saving no longer interrupts brush strokes or re-saves unchanged painted layers when hovering, selecting, or switching tools.
- Dragging, panning, and painting stay smoother when masked layers are on the canvas and when comments, collaborators, or pixel selections are not active.

## v0.11.1 - 2026-12-10

### Added

- Connect coding agents from Settings › Agents. Add Punch Press to Claude Code, Codex, Cursor, OpenCode, Antigravity, GitHub Copilot CLI, or VS Code in one click, see which agents are connected, or copy a ready-made command or config snippet.
- Install Punch Press in Claude Desktop with the punchpress.mcpb bundle.

### Changed

- Updated Electron and the app's dependencies to current, patched versions.

## v0.11.0 - 2026-12-10

### Added

- Select pixels the way Photoshop does: Marquee, Lasso, Polygonal and Magnetic Lasso, Magic Wand, Quick Selection, and Select › Color Range. Add, subtract, and intersect with Shift and Option, then Feather, Expand, Contract, Smooth, Border, Inverse, Transform Selection, and save selections as channels.
- Paint a selection directly in Quick Mask mode with Q.
- Cut, copy, fill, clear, and crop to the active pixel selection, and run Generative Fill on it.
- Add layer masks, vector masks, and clipping masks (Option+Command+G). Paint masks with the brush, Option-click a mask to view it, Shift-click to disable it, Command-click to load it as a selection, and make a mask from the selection or from transparency.
- Leave comments pinned to a layer, a point, or a region, with threads you can reply to and resolve. Comments save inside the document.
- Edit a document together live: open it in a shared room and see other people's cursors, selections, and edits, including painted pixels.
- Let AI agents edit documents over MCP. Agents create and change text, shapes, images, and artboards, read and answer comments, take screenshots, and show a named cursor while they work.
- Import layered SVGs, including AI-generated layered artwork, as editable text, shapes, gradients, and images. Text on a circle or arch stays editable as curved text.
- Render documents to PNG or SVG from the command line without opening the app.

### Changed

- Documents now store artboards, comments, assets, and fonts in a new versioned format. Documents saved by this release need this release or newer.
- Moving or resizing a layer brings its mask along unless the mask is unlinked.

### Fixed

- Painting on a layer after moving it inside an artboard lands where you paint and keeps unsaved strokes.
- Cropping can be undone in one step.
- Transparent artboards export with a transparent background.

## v0.10.0 - 2026-12-08

### Added

- Snap moved and resized objects to nearby edges and centers, with faint guide lines showing the alignment. Hold Command to drag freely, or toggle snapping with Shift+Command+; or View › Snap.
- Flip selections horizontally or vertically with Shift+H and Shift+V, the right-click menu, or Object › Flip.
- Kern letter pairs with Option+Left/Right and raise or lower letters with Option+Shift+Up/Down while editing text, or use the new Kerning and Baseline fields in the properties panel.
- Hold Option while resizing to scale from the center, and Shift while rotating to snap to 15° steps. Shift and Option take effect mid-drag.
- Open PNG and JPG images directly as new documents.
- Make artboards transparent, shown with a checkerboard background.
- Use much larger brush and eraser sizes, and resize the brush with [ and ] or by dragging.

### Changed

- Shift-dragging locks movement to a steady horizontal or vertical axis, whatever the object's rotation.
- Imported, dropped, and pasted images land inside the artboard under them and fit when they are larger.
- Text in edit mode shows a thin underline instead of a box, and new text on a dark artboard starts white.
- Escape now keeps your typing when leaving text edit mode.
- Documents that use kerning or baseline shift require this release or newer.

### Fixed

- Large erasers and brushes paint all the way to the cursor edge while the mouse rests mid-stroke.
- The text caret stays visible on dark artwork and lines up with kerned letters, and the selection highlight covers exactly the selected letters.
- The text tool shows an I-beam over artboards and existing objects.

## v0.9.0 - 2026-10-10

### Added

- Build layered artwork with multiple fills and strokes, reorder them, and control each layer's visibility and opacity.
- Apply linear gradients to fills and strokes, with editable colors, opacity, and gradient stops.
- Align strokes inside, outside, or along the center of text, shapes, and paths.
- Add drop shadows to text, shapes, paths, vectors, and groups, and recolor shadows through Selection Colors.
- Paste images directly from the clipboard onto the canvas.

### Changed

- The workspace has compact controls, floating panels, native platform fonts, and document tabs integrated into the desktop title bar.
- Large designs respond more smoothly when dragging groups, editing properties, undoing, panning, and continuously zooming.
- Selected objects can be dragged from anywhere inside their selection bounds, and double-clicking drills into groups.
- Older appearance data upgrades when opened. Documents saved with the new appearance and effects controls require this release or newer to preserve those features.

### Fixed

- Canceled drawing and transform gestures restore the original artwork, and Escape cancels shape placement.
- Saving during an edit and switching away from the scratchpad preserve the correct document state.
- Documents retain unresolved fonts, numeric property drafts, and text warp values outside slider ranges.
- Canvas editing more reliably preserves path joins, boolean-operation layer names, and text-path dragging.
- Color edits commit on outside clicks, and clicks in popups no longer start canvas selections.
- Browser file tabs avoid duplicates, asset search pagination follows the submitted query, and manual desktop update checks show feedback.

## v0.8.0 - 2026-08-11

### Added

- Paint and erase directly on finite image and Frame layers with native Brush presets, adjustable size, opacity, flow, hardness, spacing, angle, roundness, smoothing, scatter, and jitter.
- Crop Raster layers non-destructively, expand them to recover retained pixels, and undo or redo pixel edits and geometry changes together.
- Inspect and edit individual source pixels at high zoom with crisp sampling and an aligned pixel grid.
- Import and organize image assets as editable Raster layers, including Frame clipping and export support.

### Changed

- Raster drawing now stays responsive across large 4500×5400 Frames and 5000×5000 images, including strokes that leave and re-enter a Frame or image boundary.
- Imported images retain their natural pixel dimensions instead of being reduced to fit the viewport, preserving source fidelity for later editing.
- Image resizing preserves proportions by default, supports deliberate non-proportional resizing, previews changes live, and resamples the underlying pixels once when committed.
- Canvas zoom and pan feel more direct: rapid zoom-button clicks accumulate correctly, the zoom percentage can be scrubbed horizontally, trackpad pinch stays inside the editor, and Space reliably prioritizes viewport panning.

### Fixed

- Brush and Eraser strokes no longer flash, shift, duplicate, disappear, or leave stale gaps while drawing, committing, undoing, or crossing Raster boundaries.
- Frame-clipped Raster layers reveal re-entering pixels during live drags and preserve their Frame membership during canvas moves.
- Crop previews reveal retained pixels immediately, keep excluded pixels clipped, and orient all four corner handles correctly.
- High-zoom Raster presentation and pixel grids remain stable and aligned while zooming, panning, resizing, rotating, and changing viewport position.

## v0.7.0 - 2026-05-27

### Added

- Performance diagnostics now include durable large-SVG interaction benchmarks for tracking dense vector drag behavior over time.

### Changed

- Imported SVG artwork is much faster to select, hover, drag, resize, rotate, zoom around, and recolor, especially for deeply nested vector files.
- Group, vector, and shape transforms now use steadier transform frames, so rotated and resized artwork stays aligned with its selection handles.
- Drawing and resizing shape layers feels more direct, with less preview jitter while dragging.

### Fixed

- Complex SVG imports now preserve more visible appearance details, including opacity and nested vector rendering cases that previously looked wrong.
- Dense layer trees and selection color summaries no longer cause broad panel refreshes during common canvas interactions.
- Desktop development installs now repair missing Electron binaries more reliably in fresh worktrees.

## v0.6.0 - 2026-05-21

### Added

- Artboards are now first-class framed production surfaces with canvas frames, layer icons, property controls, clipping behavior, and export boundaries.
- Workspace tabs let you keep a scratchpad and file-backed documents open side by side, with new-file presets and unsaved-change prompts.

### Changed

- Editor controls are more consistent across the properties panel, color picker, sliders, segmented controls, and select fields.
- Text-on-circle editing is easier to discover, with path edit actions in the inspector and toolbar plus a clickable selected-circle guide.

### Fixed

- New text placement now stays centered on the click point more reliably.
- Circle path editing now exits from outside clicks, keeps text size stable while resizing the path, and preserves visible text dragging behavior.
- Desktop release packaging now uses refreshed vulnerability-scanned dependency pins so mac artifacts build reliably from a clean install.

## v0.5.0 - 2026-04-30

### Added

- Vector editing is broader and more direct, with stronger point, curve, corner, and compound-path workflows for refining artwork without leaving the canvas.
- SVG imports now come in with more of their editable structure intact, so imported vector artwork behaves more like native PunchPress layers.
- Canvas hit testing is more precise across text, shapes, groups, and vector artwork, making selection and edit-mode entry feel more predictable.

### Changed

- Canvas overlays, hover previews, cursors, and transform handles now share a cleaner visual system that makes selection, editing, and drag feedback easier to read.
- Layers and context menus expose more vector operations where you are already working, including clearer compound-vector actions and edit controls.
- Text tracking and circular text path editing are smoother, with steadier panel controls and better layout behavior while adjusting type.

### Fixed

- New text placement preloads the default font before measuring, so inserted text lands in the right spot more reliably.
- Undoing a pen path now steps back point by point while drawing on the page.
- Detailed vector and text editing sessions have fewer rough edges around hover feedback, path guides, and selection state.

## v0.4.0 - 2026-04-16

### Added

- Draw and refine editable vector artwork with a much fuller pen-and-points workflow, including anchor and handle editing, multi-point selection, point insertion and deletion, path closing and joining, and live corner rounding on eligible paths.
- Combine overlapping shapes and vector artwork with Unite, Subtract, Intersect, and Exclude, while keeping the result editable for further path work.
- Import supported `.svg` artwork directly into the current document as editable vector layers instead of treating it like a flattened asset.

### Changed

- Shape and vector path editing now feel like one coherent system, with clearer `Edit path` controls, better nested vector layer behavior, and inspector controls that make mixed-color selections easier to retouch.
- Canvas interaction polish is noticeably stronger across path editing, transforms, hover feedback, and zooming, with cursor language that does a better job signaling what will happen before you click.
- The Mac app now wires more editor actions into the native menu flow, making core document commands feel more at home on desktop.

### Fixed

- Corner-radius editing on vector paths is steadier at its limits, so precise rounding work is less likely to jump or destabilize.
- Inserted text lands centered under your click, and the dark seam that could appear across the canvas has been removed.
- Pen hover states, anchor feedback, and panel labels are more consistent during detailed vector editing sessions.

## v0.3.0 - 2026-03-26

### Added

- Group layers together, drill into grouped artwork, and move or transform grouped selections without breaking your layout apart.
- Create and edit shape layers directly on the canvas with dedicated placement controls, resize handles, and shape properties in the inspector.
- Bend text more freely with inline warp controls, circular text paths, and scrub-based sliders that make fine adjustments much faster.
- Use the new performance panel to inspect drag benchmarks, run soak checks, and spot slow-frame issues while tuning heavier documents.

### Changed

- Canvas transforms now feel more direct and reliable, with editor-owned selection overlays and steadier drag, resize, rotate, and hover behavior.
- Property panel controls and focus states are more polished across the editor, making common adjustments easier to scan and tweak.
- Desktop builds now keep the in-app update indicator polished while preserving app quit flows more reliably on macOS.

### Fixed

- New text starts straight instead of picking up a default warp before you ask for one.
- The text caret stays visible more consistently while editing on the canvas, and the pointer tool returns after text placement as expected.
- Font and color picker interactions are cleaner, settings dialogs dismiss properly on outside click, and dark panel text is easier to read.

## v0.2.2 - 2026-03-13

- Fixed mac desktop auto-updates so released builds can detect and download new versions reliably again.
- Published updater metadata now points at the ZIP feed the app uses for in-place updates, while the DMG remains available for manual installs.

## v0.2.1 - 2026-03-13

- PunchPress now shows a compact in-app indicator while a desktop update is downloading, so you can see progress without leaving the canvas.
- When an update finishes downloading, the app keeps a restart action in the titlebar lane so you can install it later instead of losing the prompt.

## v0.2.0 - 2026-03-13

### Added

- Browse fonts installed on your Mac directly in PunchPress and swap missing fonts before export instead of guessing replacements.
- Pick text colors with a full color picker in the properties panel for faster visual tuning.
- Reopen recent PunchPress documents from the desktop app with clearer recent-file controls.

### Fixed

- Text editing now stays aligned with the editable frame, which makes in-place text updates much more predictable.

## v0.1.0 - 2026-03-12

- PunchPress is here.
- Create layered print-on-demand designs on an infinite canvas with editable text and expressive warped text effects.
- Save your work as PunchPress files, reopen recent projects quickly, and export finished SVG artwork when you're ready to produce.
- Open `.punch` files directly from Finder and use a signed Mac app that can keep itself up to date automatically.
