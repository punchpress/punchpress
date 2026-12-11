---
summary: Defines live rooms: people and agents editing one document together, collaborator cursors and the agent working shimmer, undo, images, and when a client must reload.
read_when:
  - changing room mode in the web app, collaborator cursors, or the agent working label
  - debugging an edit that did not reach another person or an agent edit that landed on someone's undo stack
---

# Live sync

A room is one shared document. Everyone in it, people in the browser and
agents over MCP, sees the others' edits as they land.

- Opening the web app with `?room=<id>&sync=<server>` (optionally
  `&name=<display name>`) opens that room's document in the first tab in
  place of the Scratchpad. It is never autosaved locally and never shows as
  unsaved; the room keeps it. Without those parameters, and in Electron, the
  app is unchanged.
- Each person shows to the others as a cursor with a name tag and an outline
  on what they have selected. A tab picks its own color; the name is
  `name` or "Guest".
- An agent shows as a cursor that walks over the layers each edit touched,
  plus a "<agent> is working" shimmer on the frames it is changing. Both go
  away when the agent finishes or disconnects.
- Undo is per person. Another person's or an agent's edit is never on your
  undo stack; undoing your own change leaves theirs in place.
- A drag, scrub, or stroke in progress is not interrupted: other people's
  edits apply when it ends.
- An agent's edit tool returns only after the room accepted the edit, so the
  agent's next read already sees it.
- Images and painted pixels are stored by the sync server and referenced by
  URL. Painting publishes the new pixels about 1.5 s after the last stroke.
- Joining shows "Joining <room>…" until the document arrives. If the room
  runs a different version of Punch Press, or closes the connection, editing
  stops with "Reload to keep editing".
- Agent screenshots and frame exports are not available through the sync
  server yet.
