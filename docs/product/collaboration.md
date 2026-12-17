---
summary: Defines multi-user and agent live sync rooms (cursors, pixel halos, per-person undo, asset sync) and canvas comment pins, threads, agent fix states, and persistence.
read_when:
  - changing room mode (`?room=&sync=`), collaborator cursors, agent working halo, or remote undo isolation
  - changing the Comment tool (`C`), comment pins, threads, agent `fixing`/`fixed` workflow, or comment persistence
---

# Collaboration: Live Sync & Comments

## Live Sync Rooms

A room is one shared document edited live by people in browsers and agents over
MCP:

- Opening the web app with `?room=<id>&sync=<server>[&name=<display name>]`
  replaces the Scratchpad tab with the room document (never locally autosaved or
  marked unsaved; Electron and plain web launches are unchanged).
- People appear as colored cursors with name tags (`name` or `"Guest"`) and
  selection outlines. Their cursors follow live input with short smoothing.
  Agent cursors glide between edited layers, easing into turns and pointing
  along the curve. Name tags stay upright. A multicolor pixel halo outside
  each active frame and a `"<agent> is working"` label identify work until
  completion or disconnect. Agents sharing a frame share a halo and count.
  Reduced motion keeps the halo still and places cursors directly at each
  update. These indicators are canvas overlays and never appear in exports.
- **Undo & gesture safety:** Undo is strictly per person (remote human/agent
  edits never enter your undo stack). Undo and Redo preserve other people's
  changes to the same layer, including later changes to the same property.
  Undoing a competing edit restores the value the room accepted just before it.
  Redoing layer creation retains a teammate’s edits and respects their deletion,
  including after reconnecting. Remote edits wait until active drags, scrubs,
  or strokes finish. Agent edit tools return only after room acceptance.
- Images and painted pixels sync by URL through the sync server (painting
  publishes ~1.5 s after the last stroke). Version mismatches or disconnects
  halt editing with `"Reload to keep editing"`.

## Comments (`C`)

People pin numbered comments on the canvas; agents reply and mark fixes:

- **Pinning:** Click pins to the topmost painted layer under the pointer (else
  innermost artboard) at its top-right corner (`Alt` pins exact spot); click on
  empty canvas pins a point; drag marks a region. Primary button only; `Esc`
  cancels drag or closes open threads/composers.
- **Tracking:** Pins follow layers through move, resize, rotate, flip, and hide;
  multiple pins on one layer fan out in stable, never-reused number order.
  Deleting a layer converts its pins into canvas points at their drawn
  positions; undoing re-attaches them unless moved.
- **Threads & agent states:** Oldest-first replies with `Agent` badges. People
  resolve/reopen threads (resolved pins hide unless "Show resolved comments" is
  on; deleting the last comment deletes the thread). Agents set `fixing` (amber
  spinner) and `fixed` (green "Fixed, review"), never resolve; a human reply on a
  fixed thread hands it back.
- **Persistence:** Comments never enter undo history, mark the document dirty,
  save in `punch:comments` (standalone SVG) or `comments.json` (workspace
  folder), and never appear in exports.

## Related

- [Live sync internals](../internals/sync.md)
- [Store and history internals](../internals/store-and-history.md)
