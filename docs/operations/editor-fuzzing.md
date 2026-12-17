---
summary: Design targeted campaigns, run and replay general editor sweeps, and verify candidate failures in the real UI.
read_when:
  - testing interactions across selection, transforms, tools, history or document persistence
  - triaging saved editor traces or deciding whether to keep a new check
---

# Editor fuzzing

Use the [testing workflow](testing.md) to choose a campaign. Both approaches
use the same public editor commands and queries as the app.

## Targeted campaign

1. Pick an interaction and a concrete failure the user would notice. Build a
   small starting scene that makes the failure possible. Vary one condition
   at a time before combining them.
2. Predict the outcome from the starting scene and actions. For example,
   derive the top visible layer from the intended reorder, then compare it
   with the actual click target. Asking the hit tester for both answers
   would hide a picking bug.
3. Exercise the boundary at risk. Use the headless `Editor` for geometry and
   history, real browser input for focus and pointer routing, and native
   `.design` save and load for persistence. A synchronous serialization
   round trip cannot exercise edits made while a save is in progress.
4. For a new check, replay a known defect or deliberately change one
   observation locally. Confirm it fails for the right reason and passes on
   the clean case. Keep this comparison local.
5. Save the revision, seeds or action sequence, replay command, expected
   and actual results, and relevant traces under ignored `.sync-data/`.
   Count completed checks separately from skips. If the intended gesture
   never started or a required observation is missing, report that behavior
   as inconclusive. Fix the setup before scaling up.

## General sweep and replay

```sh
bun run fuzz -- --run-id pilot --seed-start 20261216 --seeds 25 --steps 80
bun run fuzz -- --replay .sync-data/editor-fuzz/pilot/ledger.json --repeat 3 --minimize
```

Choose a new run ID and seed range each time. Keep the original ledger, JSONL traces and revision. Read the report before replay. The runner stops each sequence at its first failure and pauses a batch at three distinct error signatures. A nonzero exit during discovery or replay calls for review.

- Compare attempts, document and session changes, and successful checks. A canceled drag should leave the artwork untouched. Resizes that never change geometry indicate a coverage gap.
- Read `coverage.skipped` for the reasons a check could not run. A sequence can pass its invariants while skipping a hit probe. A replay that skips the original failing action check is `uncertain` and exits nonzero.
- Replay representative actions in their original scene. Minimization starts with the shortest reproduced trace per signature. Check the causes before counting duplicates. Investigate divergent hashes and invalid inputs separately.
- Once the pilot exercises the intended behavior, try up to 50,000 steps on fresh seeds. Stop at three unresolved high-severity findings. Scale further only when more steps are likely to reach new states.

### What the general sweep checks

Every completed step checks hierarchy and paint order, selection, finite geometry, closed history steps and serialization. Additional checks cover multi-step drags, modifier changes, duplication, cancellation, layer drops, overlap hits, path editing, undo/redo and synchronous save/reopen. Activating a tool alone says nothing about its editing behavior.

## Verify through the UI

Drive the app with real input through the [browser helpers](../../apps/web/tests/e2e/helpers/editor.ts) or [recorded scenarios](recorded-scenarios.md).
For overlap and picking, [`observePoint(page, artboardId, world)`](../../apps/web/tests/e2e/helpers/appearance-sweep.ts)
returns the canvas RGB, rasterized SVG export RGB, editor hit target and
screen coordinates for one world point. Predict the color and layer from
the fixture. Click those coordinates and check the editor selection and
the visible Layers row, as in the [masked photo test](../../apps/web/tests/e2e/mask-canvas.spec.ts).
For other journeys, use [scenario observations](../../scripts/scenario/actions.ts).

Use `dragLayerBelow` or `dragLayerOnto` to move rows. `getLayerRows` reads
the mounted rows in display order, including active and selected state.
Check the expected rows are present. A collapsed or scrolled-out row
can be absent even when its layer still exists. The [reorder test](../../apps/web/tests/e2e/layer-order.spec.ts)
checks both orders before the drag, after the drop and after Undo.

```sh
PUNCHPRESS_TEST_PORT=$(dev-port 3) bun run test:e2e -- -g 'passes through a hidden photo|reordering layers updates canvas'
```

If Playwright stalls while saving `--trace=on` under Node 26, retry with
Node 22 on `PATH` and confirm the ZIP opens.

See [what belongs in the repo](../decisions/editor-verification.md) before promoting a campaign helper into the general fuzzer.
