---
name: design-principles
description: "Use before choosing PunchPress product behavior or architecture across gestures, editable documents, print rendering, desktop agents and React hosts."
---

# Choose what the next edit must preserve

A designer may start a print in Studio, let an agent edit a second file,
then hand off artwork to someone who needs both editable layers and a
trustworthy print. When options compete, work through these in order.

1. **Protect the intended document.** Identify the caller and target before
   dispatch. Native menus follow the active tab. A [desktop agent](../../../docs/product/documents-and-workspace.md)
   that opened a file keeps targeting it across tab switches. Closing its
   tab makes the next edit fail. An unbound agent follows the active
   document and has no target on Home. If an agent opens a file already
   open in Studio, its save includes the designer’s unsaved edits too.
2. **Keep edits reversible at the right level.** React captures input. Give
   canvas, panel and automation paths the same [engine semantics](../../../docs/decisions/interaction-ownership-boundary.md).
   Preview a drag, commit a changed drop once, cancel on focus loss. Undoing
   a committed move to simulate cancellation can destroy Redo. In a
   [room](../../../docs/product/collaboration.md), local Undo must preserve later peer edits.
3. **Decide separately what survives Undo, Save and Export.** Undoing a
   [marquee](../../../docs/product/images-and-raster.md) keeps the current tool and layer
   without dirtying the file. Saving a selection channel changes the file.
   Comments dirty a file and save with it but stay outside drawing history
   and print. Classify new state against [store and history](../../../docs/internals/store-and-history.md)
   before adding a record. Keep viewport caches out of the file.
   [Save](../../../docs/internals/document-and-export.md) captures one checkpoint and leaves
   later edits dirty. A Design delivery keeps all editable artwork but
   strips unselected renders and print outputs from the copy. Cancel
   delivery if the art changes during rendering.
4. **Preserve the artwork before chasing frame time.** Keep full-resolution
   [resident pixels](../../../docs/decisions/raster-resident-canvas-surface.md) authoritative through release.
   Cache a small artboard only if it still looks like the live artwork.
   Dropping shadows at low zoom misleads the designer even if export is
   perfect. Use the [shared rendering path](../../../docs/internals/infinite-canvas.md).
   A [fallback font](../../../docs/product/fonts.md) is only a preview. Save the
   original descriptor and block print for unresolved visible text in the
   target. Other frames can still print. The contract makes no guarantee
   for hidden text inside the target.
5. **Fit the host.** Studio supplies its own toolbar. The [bare embed](../../../docs/reference/embedding.md)
   offers slots and hooks, with shortcuts scoped to the focused editor.
   Associate external host controls through `useChromeProps()`. A window-wide
   selection listener can make the first instance drive every toolbar.
   Check [callback lifetime](../../../docs/internals/react-and-platform.md) across supported React peers.
