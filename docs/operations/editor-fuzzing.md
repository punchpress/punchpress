---
summary: Run and replay seeded editor checks and verify candidate failures in the real UI.
read_when:
  - testing interactions across selection, transforms, tools, history or document persistence
  - triaging saved editor traces or deciding whether to keep a new check
---

# Editor fuzzing

Use the public headless Editor to explore many action sequences cheaply. Use [recorded scenarios](recorded-scenarios.md) or Playwright to verify what a user sees. Both run on demand.

## Pilot and replay

```sh
bun run fuzz -- --run-id pilot --seed-start 20261216 --seeds 25 --steps 80
bun run fuzz -- --replay .sync-data/editor-fuzz/pilot/ledger.json --repeat 3 --minimize
```

Choose a new run ID and seed range each time. Keep the original ledger, JSONL traces and revision. Read the report before replay. The runner stops each sequence at its first failure and pauses a batch at three distinct error signatures. A nonzero exit during discovery or replay calls for review.

- Compare attempts, document and session changes, and successful checks. A canceled drag should leave the artwork untouched. Resizes that never change geometry indicate a coverage gap.
- Read the triage report and replay the representative actions in their original scene. Minimization starts with the shortest reproduced trace per signature. Check the causes before counting duplicates. Investigate divergent hashes and invalid inputs separately.
- Once the pilot exercises the intended behavior, try up to 50,000 steps on fresh seeds. Stop at three unresolved high-severity findings. Scale further only when more steps are likely to reach new states.

## What the checks cover

Every completed step checks hierarchy and paint order, selection, finite geometry, closed history steps and serialization. Targeted checks include multi-step drags, modifier changes, duplication, cancellation, layer drops, overlap hits, path editing, undo/redo and save/reopen. Activating a tool alone says nothing about its editing behavior.

## Verify through the UI

For a feature-specific investigation, keep the script and evidence under ignored `.sync-data/`. Reuse the [browser helpers](../../apps/web/tests/e2e/helpers/editor.ts), [pixel decoder](../../apps/web/tests/e2e/helpers/png.ts) and [scenario observations](../../scripts/scenario/actions.ts). Use real input, predict the result independently and change one condition to confirm the check can fail.

For example, drag a layer row and compare the visible row order, overlap pixel and canvas click target. Then reorder from the canvas and verify the panel follows. Include undo, cancellation and both selection orders when relevant. Report the smallest reproduction and what remained untested.

Keep a new generator or check when it covers a recurring class of interactions. Prefer one narrow [behavioral regression](testing.md) for a confirmed fix. Leave one-off campaigns, historical comparisons and raw evidence out of the permanent suite.
