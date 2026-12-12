---
summary: Defines PunchPress performance test labels, span events, artifacts, budgets, and browser trace integration.
read_when:
  - adding performance instrumentation, benchmark scenarios, flame-chart artifacts, or frame-budget gates
  - renaming performance labels or deciding whether a measurement belongs in app code or benchmark code
  - debugging mismatch between in-app performance spans, CLI artifacts, and browser trace output
---

# Performance Tests

Performance tests answer three questions:

- Did an editor workflow stay inside its frame budget?
- Which frames were slow?
- Which product or architecture boundary made those frames slow?

They are for repeatable timing work. They are separate from product behavior
tests, but they use the real editor whenever possible so command-line runs, the
performance pane, and trace artifacts describe the same system.

## Run Them

| Command                         | Use                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| `bun run test:performance:unit` | Fast unit tests for performance buffers, summaries, hooks, and controller behavior |
| `bun run perf --list`           | List benchmark scenarios                                                           |
| `bun run perf --list --json`    | List benchmark scenarios as `{ id, label, description }`                           |
| `bun run perf <id>`             | Run one benchmark scenario from the command line                                   |
| `bun run perf:json <id>`        | Print the benchmark result payload for CLI inspection                              |
| `bun run perf:flame <id>`       | Include flame-chart spans in the JSON result                                       |
| `bun run perf:trace <id>`       | Include flame spans and a browser trace artifact                                   |

Humans can also run scenarios from the in-app performance pane. Agents should
prefer the command line because it is repeatable and produces artifacts.

### Diagnostic Options

`bun run perf`, `perf:json`, `perf:flame`, and `perf:trace` accept targeted
diagnostic options:

| Option                 | Use                                                             |
| ---------------------- | --------------------------------------------------------------- |
| `--frames <count>`     | Run fewer or more benchmark frames while isolating a bottleneck |
| `--node-count <count>` | Override supported benchmark fixture size                       |
| `--timeout-ms <ms>`    | Give intentionally slow diagnostics enough time to complete     |

Default scenario options are the baseline. Diagnostic overrides are still
first-class CLI support: use them to narrow slowness, and include the options
shown in the result artifact when comparing runs.

### Browser and Build Options

| Option                        | Use                                                                                                                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--prod`                      | Measure a production build: `vite build` into `apps/web/dist/perf`, served by `vite preview`. No dev React and no StrictMode double effects. Primary numbers for frame-cost work. |
| `--browser chromium`          | Full Chromium with GPU raster instead of the default headless shell, which rasterizes on the CPU and overstates raster cost for zoom and filter work.                             |
| `--dpr <scale>`               | Device pixel ratio, for DPR 1 and 2 comparisons.                                                                                                                                  |
| `--viewport <width>x<height>` | Page size; the default is Playwright's Desktop Chrome 1280 × 720.                                                                                                                 |

The perf build sets `VITE_PUNCHPRESS_PERF_BUILD=1`, which keeps the
`window.__PUNCHPRESS_EDITOR__` automation handle that dev builds expose.
Shipped builds never have it. Perf specs use the same switch:
`PUNCHPRESS_PERF_PROD=1 bunx playwright test --config playwright.performance.config.ts <spec>`.
Production mode never reuses a server already running on the port. Specs
that import app source modules in the page (`large-svg-held-drag`) run in
dev mode only. Record
the mode, browser, DPR, and viewport with every comparison.

## Agent Workflow

Use the CLI for normal performance work. Do not open or click around in the app
unless the task is specifically about the performance pane UI.

1. Discover scenarios with `bun run perf --list --json`.
2. Run the target scenario with `bun run perf:json <id>`.
3. Inspect `summary`, `spans`, `metrics`, `counters`, `nodeStats`, and
   artifact paths.
4. Re-run with `bun run perf:flame <id>` when frame summaries say a scenario is
   slow and span timing is needed.
5. Re-run with `bun run perf:trace <id>` only when app spans do not explain the
   slowness.

## What You Get

| Artifact             | Contract                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------ |
| `<id>-result.json`   | Benchmark result, summaries, counters, and flame spans when `--flame` or `--trace` is used |
| `<id>-snapshot.json` | Full performance controller snapshot after the run                                         |
| `<id>-trace.json`    | Browser trace JSON with PunchPress marks when `--trace` is used                            |

The in-app performance pane is the live inspection surface. It should show
frame-level slowness and let the user inspect which spans contributed to the
slow frame.

## Terms

| Term                     | Meaning                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Benchmark scenario       | A repeatable workflow such as dragging 500 text nodes or resizing a large SVG                                |
| Frame sample             | One rendered frame with duration, counters, and span buckets                                                 |
| Span                     | One timed product or architecture boundary with `startMs`, `endMs`, `durationMs`, and nesting depth          |
| Counter                  | A counted value such as rendered canvas nodes or visible layer rows                                          |
| Metric                   | A benchmark-recorded sample, such as action-to-settled-frame latency, summarized as count, p50, p95, and max |
| Flame span               | A timestamped span retained so the pane or JSON artifact can draw a flame chart                              |
| Measured PunchPress Work | A derived flame-chart row covering the app spans retained for the selected frame                             |
| Unattributed Time        | Frame time not covered by retained PunchPress spans                                                          |
| Browser trace            | Browser trace output enriched with PunchPress marks                                                          |
| Budget                   | A pass/fail threshold, usually the 120 FPS frame budget                                                      |

## Label Registry

All performance labels live in `PERF_SPANS` and `PERF_COUNTERS` in
`packages/engine/src/document/perf/perf-labels.ts`. That file is the exhaustive registry
of labels the app may emit.

Span labels use dot-separated, lower-camel architecture names:

| Label family                     | Use                                                              |
| -------------------------------- | ---------------------------------------------------------------- |
| `pointer.move.handle`            | App-owned pointer event handling                                 |
| `pointer.down.hitTest.deep`      | Canvas pointer boundary work                                     |
| `selection.select.apply`         | Selection command boundaries                                     |
| `selection.bounds.compute`       | Selection frame or bounds computation                            |
| `selection.appearance.aggregate` | Selection properties, colors, and mixed values                   |
| `transform.drag.update`          | Move, resize, rotate, and active transform work                  |
| `viewport.pan.update`            | Pan, zoom, and viewport focus work                               |
| `render.canvasNode`              | Render counters or render spans                                  |
| `render.canvas.react`            | React render work for canvas stage content                       |
| `store.selection.reduce`         | Store update and reducer work                                    |
| `import.svg.parse`               | SVG import normalization work                                    |
| `document.load.apply`            | Document load or insertion work                                  |
| `document.group.apply`           | Structural document commands (group, ungroup, reorder, reparent) |
| `history.undo.apply`             | Undo and redo                                                    |
| `render.placement.durable`       | Canvas shell placement after store writes and during previews    |

The table above is a reader guide to the naming scheme, not the full list. Add
new labels to the registry first, then use the registry constant at the call
site.

Labels describe stable product or architecture boundaries. Do not put benchmark
scenario names into span labels. For example, `large-svg-resize` is a
valid benchmark id, but `largeSvg.resize` is not a valid app span.

## Events

Performance capture records:

- frame samples with duration, counters, and span buckets
- timestamped spans with `label`, `startMs`, `endMs`, `durationMs`, `depth`,
  and optional `frameId`
- benchmark results with summaries, counters, node stats, span summaries
  (count, p50, p95, max, total), metrics, and flame spans
- browser trace marks when browser trace capture is enabled

Aggregated summaries are for quick pass/fail and comparison. Timestamped spans
are the source for flame charts.

## Flame Chart Terms

The flame chart starts with the selected frame duration. Under it, the pane
derives two high-level rows:

- `Measured PunchPress Work` covers the retained PunchPress spans for that
  frame. It is a UI summary, not an emitted span label.
- `Unattributed Time` covers the remaining frame duration. It may be browser
  layout, paint, compositing, scheduling, vsync wait, garbage collection, OS
  noise, or PunchPress work that is not instrumented yet.

Do not call the remainder OS time or idle time. The app does not know that.
Use browser trace only when the retained PunchPress spans do not explain a slow
frame.

## Benchmark Scenarios

Benchmark scenarios may use fixture names because they name repeatable workflows:
`large-svg-resize`, `text-nodes-dragging-50`, and similar ids are valid
benchmark metadata.

Benchmark code should call editor/product operations and let instrumentation
inside those operations emit spans. If a benchmark needs to wrap a whole
operation because no architectural span exists, add the span at the operation
boundary instead.

Discrete-command scenarios measure the command with its engine span and record
`<action>.settleMs`: the time from the command to the second following frame,
which covers the React and placement work the command scheduled. Prepare the
fixture and selection outside each sample, assert that the command changed the
document, and measure undo and redo as their own operations. Drag scenarios
record `drag.begin.settleMs`, `drag.heldFrameMs`, and `drag.release.settleMs`,
and every drag ends displaced, because a drag that returns to its origin
commits nothing.

Group action scenarios run on an imported-SVG tree near 4,000 nodes
(`--node-count` scales it): an import wrapper group, sections, 4 subgroups per
section, 6 clusters per subgroup, and three-contour path leaves, all in one
print artboard. `fixture.groupActions.*` counters report total nodes, leaves,
groups, contours, depth, placed surfaces, filter owners, and the leaves the
action affects.

| Fixture    | Shape                                                                   |
| ---------- | ----------------------------------------------------------------------- |
| `dense`    | 4 large sections; unfocused, the wrapper paints as one dense surface    |
| `expanded` | 16 small sections directly in the artboard; every leaf is its own shell |
| `shadow`   | the 16-section wrapper layout with one CSS drop shadow per section      |
| `shadows`  | the same with two shadows per section (SVG filter graph)                |

| Scenario                                                                   | Contract                                                                                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `group-actions-drag-root-dense`, `-drag-root-shadow`, `-drag-root-shadows` | Drags the whole import wrapper four times. `-shadows` checks SVG `url()` filters, which CSS `drop-shadow()` results do not cover.   |
| `group-actions-drag-section-<fixture>`                                     | Drags one section (dense, expanded, shadow, shadows) four times.                                                                    |
| `group-actions-<action>-<fixture>`                                         | Times `group`, `ungroup`, `reorder` (bring to front), or `reparent` plus undo and redo on the dense, expanded, and shadow fixtures. |

`drag-render-path.spec.ts` gates that a section drag in the expanded fixture
re-renders only the moved leaves' art, and that root drags in the `shadow`
and `shadows` fixtures promote one presentation root per drag
(`render.placementPreviewRoots.count`), write at most one root per held
frame (`render.placementPreviewWrites.count`), and re-render render layers
(`render.layerComposite.count`) only when a drag commits.

Viewport scenarios come in three workloads per appearance variant (plain,
hard and blur-24 shadows, nested 60% groups and their opacity-1 twin):

| Scenario                                                             | Workload                                                                                                                                                                                                               |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appearance-pan-200-*`                                               | Fixed-zoom translation at 21%, a constant screen-space ellipse.                                                                                                                                                        |
| `appearance-viewport-200-*`, `appearance-nested-groups-viewport-200` | Continuous anchored pinch down the 100→1% ladder and back inside one continuous-zoom session (raster reuse); the middle frame lands on 1%. Records `zoom.settleMs` from the session end to the second following frame. |
| `appearance-zoom-stops-200-*`                                        | Discrete jumps to each ladder stop with dwell frames; records `zoomStop.settleMs`.                                                                                                                                     |
| `large-svg-viewport`, `large-svg-pan`                                | Mixed pan and zoom (18%→10%) and fixed-zoom pan on the large SVG with its root selected.                                                                                                                               |
| `appearance-max-stack`                                               | Pinch 1%→6400%→1% on one node's edge; reaches both extremes.                                                                                                                                                           |

Viewport setups move the camera with `editor.moveViewportTo` and assert,
outside the timed loop, that the viewer, the engine camera, and the projected
stage landed on sampled trajectory frames (`viewport-motion.ts`). Runs measure
the host once before the loop. `slowFrameCount` counts frames over 16.7 ms;
report frames over one 120 Hz interval (missed 120 Hz deadlines) alongside it.

Raster adapter gates:

| Scenario                                     | Contract                                                                                                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `raster-canvas2d-strokes`                    | Runs high pixel zoom, normal zoom, large Eraser, low zoom, asynchronous save snapshot, and export on one resident `4500 × 5400` Raster.                                                                 |
| `raster-canvas2d-extreme-diagonal`           | Runs the full-target 4%-zoom diagonal alone for flame and browser-trace capture.                                                                                                                        |
| `raster-canvas2d-square`                     | Runs normal, 15%, and high pixel zoom plus async save/export on a resident `5000 × 5000` Raster.                                                                                                        |
| `raster-resize`                              | Resizes one resident `4500 × 5400` Raster to `3600 × 4320`, gates synchronous pointer release below 50 ms, and records resident/transient RGBA allocation expectations.                                 |
| `raster-frame-brush`                         | Draws one rapid default Hard Round stroke through the canvas pointer-event path across an initially empty `4500 × 5400` Frame at 12% zoom.                                                              |
| `raster-frame-brush-stable-plane`            | Repeats `raster-frame-brush` after corner marks have expanded the Raster content bounds. Compare the pair to detect latency caused by content-bound growth rather than brush work.                      |
| `raster-new-layer-brush-cold`                | Creates a new empty layer above an existing painted layer in a `4500 × 5400` Frame, switches to Brush, and immediately draws with zero warmup. Gated structurally by `new-layer-brush-startup.spec.ts`. |
| `workflow-creative-session`                  | Multi-step creative session (new layer brush, snapping drag, layer mask paint, Quick Mask, comments pan/zoom, undo/redo) to surface real cross-feature limiters.                                        |
| `raster-high-zoom`                           | Pans a resident `4500 × 5400` Frame/Raster at 12,800% with exact samples and the Frame-local pixel grid visible.                                                                                        |
| `raster-high-zoom-brush`                     | Draws a continuous 24 px Hard Round curve on a resident `720 × 720` Raster at 1,097% and verifies exact displayed pixels track the working surface.                                                     |
| `raster-largest-supported-plane-exploratory` | Exercises first Dab, held input, release, encode, export, and memory on a `10000 × 10000` resident plane at the current `100,000,000`-pixel area cap. Exploratory only; not a product size promise.     |

Raster spans cover surface decode, Stroke begin, first Dab, Dab application,
commit, cancel, pointer release, surface decode/encode, and document snapshot.
Counters report Dabs, dirty pixel area, direct-presentation updates, and
visual-lag frames. The runner records task latency and memory for activation,
held-stroke p95, release, save, and export work.

`raster-large-image-held-brush.spec.ts` is the browser budget gate for a
sustained 106 px Hard Round stroke on a `5000 × 5000` Raster at 15% zoom. It
also measures edge crossing, re-entry, and subsequent interior input to prevent
boundary-triggered stroke replay or a permanent renderer downgrade. Its long
diagonal excursion verifies both bounded edge work and a painted interior
sample, so skipping the crossing cannot satisfy the latency gate. The same file
verifies that the canvas placement boundary retains coalesced brush samples.

`raster-frame-edge-input.spec.ts` reproduces a 149 px Hard Round gesture on a
Brush-created Raster inside a `4500 × 5400` Frame at 15% zoom. It compares a
dense center control with repeated held-pointer exits and re-entries at the
Frame edge, measuring event-to-frame and direct working-pixel visibility. The
gate also verifies sample continuity, round-cap re-entry coverage, and bounded
working-canvas expansion.

`new-layer-brush-startup.spec.ts` and `idle-overlays-render-path.spec.ts` are
hardware-independent structural gates: they assert zero blank-PNG decodes, zero
sync `toDataURL` encodes, zero autosave serializations during strokes, zero
renders from idle comments/collaborators/pixel-selection overlays during drag,
and zero unrelated composite repaints.

Together, the `4500 × 5400` Frame scenarios at 12% and the `5000 × 5000`
held-brush gates at 15% cover normal low-zoom activation, progressively larger
strokes, edge exit/re-entry, pointer release, and follow-up input. High pixel
zoom scenarios cover crisp exact sampling and the pixel grid.

Benchmarks are scenarios, not namespaces. If a scenario exposes missing
instrumentation, fix the product boundary instead of inventing a benchmark-only
span name.

## Browser Trace

Browser trace is optional deep diagnostics for agents. Use `--trace` when a
benchmark has slow frames and the PunchPress spans are not enough to explain
where the browser spent time.

When trace capture is enabled, PunchPress spans are mirrored into
`performance.mark()` and `performance.measure()` entries with
`punchpress:<label>` names. The trace JSON lets an agent inspect browser-level
scripting, layout, paint, compositing, and long-animation-frame events alongside
PunchPress labels.

The browser trace is an adapter. The app-owned timestamped spans remain the
source of truth for the in-app pane and JSON artifacts.

## CLI Timing Path

The command-line runner starts Playwright, opens the app, opens the performance
pane, runs one benchmark scenario, then writes the controller snapshot and
result JSON. Pass `--prod` for production timings, `--reuse-build` to skip
rebuilding `apps/web/dist/perf`, and `--trials <n>` to run multiple trials and
report median + min–max range alongside host CPU load.

Timings come from inside the app:

- instrumented code calls `measurePerf()`
- `measurePerf()` records `performance.now()` start and end times
- `PerformanceController` receives those durations and optional flame spans
- the controller records frame duration from `requestAnimationFrame()` deltas
- the benchmark result summarizes frames, counters, span timings, and optional
  flame spans

Node is not the timing source. It only launches the browser run and prints the
JSON result.

## Benchmark Checklist

Before trusting a timing number or declaring a win:

1. **Measure in `--prod`** — dev React + StrictMode double effects distort frame times.
2. **Run multiple trials (`--trials 5`)** — report median and min–max range; reject any delta smaller than the run-to-run spread or measured on a busy host.
3. **Verify the work ran inside the timed window** — never `await ready` or `probe.reset()` before measuring interactive startup; assert real mutations/dabs happened.
4. **Separate timing from diagnostics** — collect clean numbers without `--trace`, then run `--flame` / `--trace` separately to find the limiter.
5. **Prefer structural gates in CI** — assert deterministic counters (renders, decodes, encodes, composite repaints) over noisy wall-clock thresholds.

## Budgets

Frame budgets belong to benchmark scenarios. Span budgets belong only to stable
architecture labels with low environmental noise. Do not add a budget to every
span by default.

The 120 FPS frame budget is about 8.33 ms per frame. Use frame budgets to catch
user-visible slowness, then use spans and traces to find where that time went.
