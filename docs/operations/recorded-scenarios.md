---
summary: Defines the on-demand native stress-document scenario runner and its reviewable browser evidence.
read_when:
  - validating several current editor tools together on a realistic design
  - investigating a cross-tool interaction, save/reopen, or stress-render regression
  - reviewing recorded scenario screenshots, video, or failure traces
---

# Recorded scenarios

Recorded scenarios are an on-demand proof surface for PunchPress workflows that
cross the real browser UI, editor state, and native `.design` persistence. They
open the deterministic [stress fixture](../../apps/web/tests/e2e/fixtures/scenarios/punchpress-stress.design), perform current-tool gestures,
and write an actual-vs-expected report with clean screenshots, an optional
full-resolution `.webm`, and a Playwright trace when a journey fails.

The recording uses the real browser editor and an in-memory file bridge. It checks the native file format, while actual OS dialogs and desktop IPC need separate checks.

## What this catches

- Cross-tool regressions that only appear when a dense document is open: node
  selection, modifier gestures, pen authoring, placement, and artboard routing.
- State-machine failures around held gestures, Escape cancellation, one-step
  undo, duplicate-on-drag, and reparenting outside an artboard.
- Browser simulations of the native `.design` bridge where Save reports success but bytes are
  empty, dirty state remains, or a reopen loses a transform or artboard.
- Rendering and interaction pressure from 248 paths, nested groups and
  compounds, transparent overlap, masks, clipping, warped text, raster nodes,
  hidden/locked layers, and off-board artwork.
- The Pen journey identifies the one new path and verifies its three-anchor
  contour is closed; Alt-drag identifies the one selected duplicate while
  preserving the source. Save/reopen closes the document tab and verifies
  the changed coordinates in a fresh editor. Going Home alone leaves the
  tab open, so opening the same file can refocus it without loading bytes.

It intentionally does not replace editor-contract tests, focused Playwright
E2E specs, or smoke tests. Use editor-contract tests for durable engine state
and geometry, focused E2E for a narrow browser contract, smoke for the regular
fast gate, and this runner when a human-reviewable artifact and a multi-step
real-UI proof are useful. It is not part of regular CI and does not add browser
test discovery.

## Commands

The root script uses the repository's deterministic `dev-port 1` allocation and
Bun 1.4.4. The default command runs every scenario headlessly and captures
screenshots; `--record` adds full-resolution video with the visible pointer,
click rings, and shortcut cues.

```bash
bun run scenario all
bun run scenario selection-modifiers --record
bun run scenario save-reopen --record --headed
bun run scenario all --record
```

Each run writes to the ignored `.sync-data/scenarios/<run>/` directory. Open
`index.html` for a browsable sample and downloadable fixture/video links, or
share the whole run folder including its fixture. Read `index.md` and each scenario's `report.md` in a review or pull request.

## Reading results

Each scenario writes `report.json` and `report.md` with the revision and
observations. Both include the replay command. A `-dirty`
revision includes local tracked changes, so save the diff for exact replay.

A mismatch is `failed`. Missing evidence, an interrupted run or a journey
with only fixture checks is `inconclusive`. Both exit nonzero. Inspect the
last checkpoint and trace before attributing a failure to the editor.

- `Actual vs expected` lists every objective check and its pass/fail result.
- Checkpoint PNGs show the clean product surface; the pointer overlay is hidden
  for these stills and remains visible in recordings.
- An unsuccessful journey keeps `failure.png` and `failure-trace.zip` when Playwright
  can produce them. The trace is for inspecting the last browser state, not a
  substitute for the failed check.
- A passed scenario is a verdict only after the native fixture opened, the
  requested UI gesture ran, and the resulting editor/bridge values matched the
  report. A video is supporting evidence, not the grader.

## Maintain, extend, prune

Keep the fixture generator deterministic and portable: change the small source
modules under `scripts/scenario/` and let the runner regenerate the `.design`
when it is absent. Add a scenario only for a current user-visible workflow;
reuse the existing Playwright helpers, include at least one objective state or
bridge assertion, and add a clean checkpoint at the meaningful transition.
When a product path changes, update its assertions and docs in the same task.
Prune a scenario when its workflow is no longer current or its checks duplicate
a smaller contract test; keep failure artifacts ignored and local.

Copyable evaluator prompt:

> Open `.sync-data/scenarios/<run>/index.html`, inspect each scenario's
> `report.md`, checkpoint PNGs, and any `.webm`/trace. Judge only concrete
> criteria: the native fixture opened with 3 artboards and 248 paths; every
> listed actual value matches expected; cancellation leaves no transient node;
> undo restores the recorded parent/transform; Save writes non-empty bytes and
> reopen preserves the changed node plus clean state. Report scenario IDs,
> failing checks, and exact evidence links; do not infer success from video
> polish or a green process exit alone.

The harness follows the evidence-first guidance in Lauren Tan's
[prove-it-works principle](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-prove-it-works/SKILL.md),
Anthropic's [agent evaluation](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
and [long-running harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps),
and OpenAI's [harness engineering](https://openai.com/index/harness-engineering/):
make success measurable, inspect the real artifact, and preserve reproducible
failure evidence.
