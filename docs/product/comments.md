---
summary: Defines comment pins, threads, agent fix status, resolve, and how comments save with a document.
read_when:
  - changing the Comment tool, comment pins, thread popovers, or the agent comment surface
  - debugging a pin that does not follow its layer or a comment that does not save
---

# Comments

People leave numbered comments on the canvas; agents answer them.

- The Comment tool (`C`) pins a comment on the layer under a click (painted
  artwork first, as the pointer tool picks), or on the innermost artboard
  when the click misses artwork. Alt pins the exact spot; otherwise the pin
  sits at the layer's top-right corner. A click on empty canvas pins a
  point; a drag marks a region, unless it ends flat or back at its start.
  Only the primary button places, and Escape cancels a drag. The tool stays
  active after posting. A click while a composer or thread is open only
  closes it.
- With any tool, Escape or a press outside an open thread or composer
  closes it. It also closes when its thread is deleted or hidden, or its
  layer is deleted.
- Pins follow their layer through move, resize, rotate and flip, and hide
  with it. Pins on one layer fan out in number order.
- Pin numbers are stable and never reused, even after a thread is deleted.
- A thread shows its comments oldest first, with an Agent badge on agent
  replies. Resolve accepts it; resolved pins hide unless "Show resolved
  comments" (beside the Comment tool in the rail) is on. A thread resolved
  while open stays open until closed and takes no replies until reopened.
  Deleting a thread's last comment
  deletes the thread.
- Agents mark a thread `fixing` while they work (amber, spinning ring) and
  `fixed` with a reply when done (green, "Fixed, review"). Agents cannot
  resolve. A person's reply on a fixed thread hands it back to the agent;
  reopening clears the agent's status.
- Deleting a layer turns its threads into canvas points where the pins drew
  (fanned-out pins stay apart);
  undoing the delete re-attaches them unless a pin was moved since.
- Comments never enter undo history, but editing them marks the document
  unsaved. They save in the document (`punch:comments` on standalone SVGs or `comments.json` in a workspace folder) and
  are not part of exports.
