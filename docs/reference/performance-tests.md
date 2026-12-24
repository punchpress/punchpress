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

## Labels

Every span and counter name is in `packages/engine/src/perf-labels.ts`. Add a new
one there first, then use the constant at the call site. Names are dot-separated
and lower-camel, such as `selection.bounds.compute`.

Labels describe stable product or architecture boundaries. Do not put benchmark
scenario names into span labels. For example, `large-svg-resize` is a
valid benchmark id, but `largeSvg.resize` is not a valid app span.

## Reading the Flame Chart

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

`bun run perf --list --json` prints every scenario with what it measures. Each one is
defined in `apps/web/src/performance`.

- Scenario ids may name a fixture (`large-svg-resize`). Benchmark code calls
  editor operations and lets the spans inside them report. If a boundary has no
  span, add one to the product code, not to the benchmark.
- Time a command from the call to the second following frame, so the React and
  placement work it scheduled is counted. Prepare the fixture and selection
  outside the timed window, and assert that the document changed.
- Every drag ends displaced. A drag that returns to its origin commits nothing.
- Viewport runs assert that the camera and the stage really moved. An earlier
  version never moved the camera and reported good numbers.
- `slowFrameCount` counts frames over 16.7 ms. On a 120 Hz display, also report
  frames over 8.33 ms.
- The 100-megapixel raster scenario is exploratory, not a promised size.

`drag-render-path`, `node-property-edit-render-path`, and
`idle-overlays-render-path` gate structure instead of time, so a slow machine
can't fail them. `new-layer-brush-startup` does too, except that its first dab
must show within 16.7 ms. `raster-large-image-held-brush` and
`raster-frame-edge-input` are the browser gates for brush latency.

## Browser Trace

Use `--trace` when frames are slow and the PunchPress spans don't explain why.
Spans are mirrored into the trace as `punchpress:<label>` marks, next to the
browser's scripting, layout, paint, and compositing events.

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
