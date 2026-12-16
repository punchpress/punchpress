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
4. Prove the check can fail. Replay a known defect or deliberately change
   one observation in a local copy, then confirm the clean case passes.
5. Save the revision, seeds or action sequence, replay command, expected
   and actual results, and relevant traces under ignored `.sync-data/`.
   Count the behaviors actually checked, including any skipped cases.

## General sweep and replay

```sh
bun run fuzz -- --run-id pilot --seed-start 20261216 --seeds 25 --steps 80
bun run fuzz -- --replay .sync-data/editor-fuzz/pilot/ledger.json --repeat 3 --minimize
```

Choose a new run ID and seed range each time. Keep the original ledger, JSONL traces and revision. Read the report before replay. The runner stops each sequence at its first failure and pauses a batch at three distinct error signatures. A nonzero exit during discovery or replay calls for review.

- Compare attempts, document and session changes, and successful checks. A canceled drag should leave the artwork untouched. Resizes that never change geometry indicate a coverage gap.
- Read the triage report and replay the representative actions in their original scene. Minimization starts with the shortest reproduced trace per signature. Check the causes before counting duplicates. Investigate divergent hashes and invalid inputs separately.
- Once the pilot exercises the intended behavior, try up to 50,000 steps on fresh seeds. Stop at three unresolved high-severity findings. Scale further only when more steps are likely to reach new states.

### What the general sweep checks

Every completed step checks hierarchy and paint order, selection, finite geometry, closed history steps and serialization. Additional checks cover multi-step drags, modifier changes, duplication, cancellation, layer drops, overlap hits, path editing, undo/redo and synchronous save/reopen. Activating a tool alone says nothing about its editing behavior.

## Verify through the UI

Drive the app with real input through the [browser helpers](../../apps/web/tests/e2e/helpers/editor.ts) or [recorded scenarios](recorded-scenarios.md).
Use the [pixel decoder](../../apps/web/tests/e2e/helpers/png.ts) and
[scenario observations](../../scripts/scenario/actions.ts) to compare what
the user sees with the editor state.

For example, drag a layer row and compare the visible row order, overlap pixel and canvas click target. Then reorder from the canvas and verify the panel follows. Include undo, cancellation and both selection orders when relevant. Report the smallest reproduction and what remained untested.

See [what belongs in the repo](../decisions/editor-verification.md) before promoting a campaign helper into the general fuzzer.
