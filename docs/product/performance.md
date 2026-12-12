---
summary: Defines PunchPress responsiveness goals, Raster stroke budgets, the in-app Performance HUD/panel, and shared app/automation benchmark expectations.
read_when:
  - changing performance budgets, the Performance HUD (`Cmd/Ctrl+Shift+P`), flame chart presentation, or benchmark scenarios
  - investigating slow-frame regressions or discrepancies between in-app and CLI benchmark results
---

# Performance, HUD & Benchmarks

## Responsiveness & Raster Budgets

- Active interactions (drag, resize, rotate, scrub, brush stroke) preview on hot
  paths and commit once at gesture end; frame cost must scale with moving
  shells, not total document size.
- **Raster strokes:** Target 60 FPS, first visible feedback ≤16.7 ms, ≤2 frames
  visual lag, no Brush-owned main-thread stall >50 ms, pointer release ≤50 ms.
  Follow-up Frame strokes reuse the resident Canvas immediately without waiting
  on async encode; sustained curves on 5000 px Rasters preserve sampled paths;
  edge crossings stay bounded by painted path, never off-plane drag distance.

## Performance HUD (`Cmd/Ctrl+Shift+P`)

- Accessible from Settings or `Cmd/Ctrl+Shift+P` (plus compact floating HUD).
- Renders recent frame timing from pre-aggregated buckets so leaving it open
  does not distort responsiveness, correlating slow frames with instrumented
  editor spans, browser timeline events, and scene context.
- Flame charts use product/architecture labels and explicitly separate
  `Measured PunchPress Work` from `Unattributed Time`.

## Shared Benchmarks

- App and CLI automation share one deterministic benchmark registry (stable id,
  human label, deterministic setup/run, structured results, clean teardown).
- Command-line runs emit structured JSON and optional trace/flame artifacts.

## Related

- [Performance operations](../operations/performance.md)
- [Performance tests reference](../reference/performance-tests.md)
- [Interaction render hot path](../decisions/interaction-render-hot-path.md)
