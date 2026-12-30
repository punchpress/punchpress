---
name: empirical-research
description: "Use to decide whether a PunchPress idea is worth pursuing, test an assumption or diagnose a regression in editing, files, rendering, desktop or embeds."
---

# Find the first observable difference

For a new idea, name who benefits on which task. Identify the
[design principle](../design-principles/SKILL.md) to protect and the
[project goal](../project-goals/SKILL.md) whose measure should improve.
Before building, specify the cheapest comparison with today's behavior
using the same task, artwork and host. State what result would justify
pursuing the idea and what would make you drop it. Synthetic tests can
show a technical gain but cannot establish user preference.

For a regression, name two plausible causes and an observation that would
separate them. In either case, use synthetic artwork, in-memory files and
local doubles for host services. Change one thing, include a control where
you expect no effect and confirm the path under test actually ran.

Use a [focused Editor contract](../../../apps/web/tests/editor-contract/) for durable behavior.
Pick one comparison and follow it to the next action.

- **Lost history or stuck input?** Undo a visibility change. Drag a grouped
  child and a loose layer, cancel, then actually Redo. Compare with a
  completed drag. If engine cancellation works, exercise blur followed by
  pointer-up in the [browser](../../../apps/web/tests/e2e/layer-drag-blur.spec.ts).
- **Local or shared history?** Change a shape’s width and undo. Repeat
  with [two in-memory peers](../../../apps/web/tests/editor-contract/sync/peer-undo.test.ts).
  Have the second peer change that width before the first undoes.
  Wait for the update and verify the second value survives.
- **Stale writer or stale view?** Delay a native save with one reused frame
  and one edited frame. Change both and post a comment before it finishes.
  Load each of two successive saves in a fresh Editor and compare records,
  comments and pixels. Check the originating tab's dirty indicator separately.
  A drawing snapshot alone misses [comments](../../../docs/internals/store-and-history.md).
- **Stale delivery?** [Send all frames, then one](../../../apps/web/tests/editor-contract/design-document.test.ts)
  to a fake Design destination. Inspect both copies for editable frames
  and selected outputs. Repeat with an edit during rendering and check
  cancellation and the working file’s dirty state.
- **Cache or source?** Compare the [same print alone and among many](../../../apps/web/tests/e2e/overview-fidelity.spec.ts)
  at equal screen size, unselected and unhovered. Confirm bitmap use, then
  hover and check picking. Compare Chromium export separately.
- **Lost ink or display change?** For a [thin stroke](../../../apps/web/tests/e2e/raster-stroke-preview.spec.ts),
  compare screen coverage and full-resolution samples while held, after
  release and after reopening at the same zoom.
  Stable pixels with changing coverage implicate presentation. Delay
  encoding a save and start a second stroke before it finishes. Check
  immediate feedback and which strokes reach the saved copy.
- **Export scope or font availability?** Put unresolved text in frame A.
  Export B, then A. Hide the text inside A and retry. Compare the
  [font check](../../../packages/engine/src/nodes/editor-fonts-api.ts) with the [font contract](../../../docs/product/fonts.md).
  Report hidden-layer behavior as an observation wherever policy is silent.
- **Wrong target or stale callback?** Check the receiving editor and its
  selection before measuring toolbar placement. Compare a [bound desktop agent](../../../apps/web/tests/editor-contract/agent/agent-documents.test.ts)
  after tab close with a fresh agent. Have the agent save an already open
  file and reopen the bytes to check for both parties’ edits.
  For React, revisit the second Studio tab and try [two bare editors](../../../examples/embed-host/)
  with host controls.
  Supply the toolbar slot when testing it. Check the affected React peer
  for [stale callbacks](../../../docs/internals/react-and-platform.md).

Report fixture, expected and observed results, control and remaining gaps.
A headless pass cannot prove focus, screen pixels or native menu wiring.
Use the [testing guide](../../../docs/operations/testing.md) for broader checks
if combinations still matter.
