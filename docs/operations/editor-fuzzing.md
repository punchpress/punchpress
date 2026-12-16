---
summary: Defines the seeded headless Editor fuzz workflow, artifact contract, replay process, and maintenance rules.
read_when:
  - validating long sequences of editor actions across tools, nodes, history, and document persistence
  - triaging a failure from the seeded Editor fuzz harness
  - extending or pruning the Editor fuzz action generator
---

# Editor fuzzing

The editor fuzz harness explores finite, context-aware action sequences against the public headless `Editor`. Each case is reproducible from its seed and its saved action list. The harness records semantic document/session hashes, serialized snapshot checks, tree and geometry invariants, action coverage, mutations, raw traces, and failure stacks.

## What it catches

Fuzzing is useful for bugs that need an unusual sequence or a boundary between subsystems:

- tool transitions, node/vector selection, path-point edits, text editing, shape placement, and hit testing;
- artboard placement and edge reparenting, groups, ungrouping, ordering, visibility, and valid parent hierarchies;
- move/resize/rotate modifiers, duplicate drags, interrupted or canceled drags, undo/redo, and history restoration;
- save/reopen semantic roundtrips after mutations, invalid tree state, missing selections, open history marks, and non-finite geometry.

It does not prove browser pointer wiring, visual pixels, asynchronous asset loading, raster paint correctness, collaboration convergence, or performance budgets. Those remain the responsibility of editor-contract, Playwright, render, sync, and performance tests.

## Why this is a separate layer

`bun run test:editor` proves known contracts with small focused cases. Playwright proves the browser path and visible interaction. Fuzzing searches a bounded state space for combinations that were not named in advance, then turns a saved action trace into a focused regression candidate. A fuzz pass is evidence for triage, not a replacement for a durable test or a product fix.

## Commands

Use the repository's `fuzz` script for normal work:

```bash
bun run fuzz -- --run-id first-sweep --seed-start 20261216 --seeds 100 --steps 100
bun run fuzz -- --replay .sync-data/editor-fuzz/first-sweep/ledger.json --repeat 3 --minimize
bun run fuzz -- --run-id fresh-sweep --seed-start 20271216 --seeds 100 --steps 100
```

Use a new run ID for each batch. Start with 50,000 actions, review results, then try 100,000 and 250,000 on fresh seeds only if the previous round is stable. Treat those as ceilings. The runner pauses after three distinct phase and error signatures for review. Group by demonstrated cause, judge severity and likelihood from reproductions, and stop exploration at three unresolved P0/P1 issues. Fix and replay before resuming from the first unused seed. A repeated signature alone does not establish a shared cause.

The default batch is 100 seeds × 100 actions. Use a small pilot after harness changes, freeze the first real sweep under a new run id, report that baseline, and only then replay, minimize, or start fresh seeds. Artifacts are volatile and belong under ignored `.sync-data/editor-fuzz/<run-id>/`.

## Reading results

`report.md` is the human entry point. `ledger.json` is the complete machine-readable case ledger; it retains every action, successful per-step hash, failure action, classification, phase, and stack. `raw-traces.jsonl` contains one complete case per line for streaming inspection. A nonzero sweep exit means at least one case stopped; it is not yet a product verdict.

Replay writes `triage/triaged-ledger.json`, `triage/minimal-actions.json`, and `triage/report.md`. Each baseline failure is reconciled as a reproduced product failure, duplicate, harness error, intermittent result, uncertain divergence, or not reproduced. The report groups reproduced failures for review. The reviewer assigns severity based on demonstrated user harm and likelihood. Inspect the actual minimized actions and hashes before deciding whether a finding is a product bug.

## Maintenance

- Keep actions public-API calls and make operands from the current editor state; indexes are resolved at execution time and are intentionally saved in traces.
- Keep geometry finite and choose only valid node types, parents, and point references. A generator exception is a harness error and must be fixed before trusting a sweep.
- Add a focused editor-contract test for a confirmed product finding. Do not encode a product workaround in the generator.
- Extend the generator only when a missing behavior or coverage gap is demonstrated. Run a pilot, inspect action counts and document/session mutations, then run a fresh bounded batch.
- Prune an action only when another action still exercises the same boundary and the ledger shows no unique coverage; preserve old ledgers as evidence.
- Keep raw run output ignored and reproducible. Do not hand-edit a ledger or report; rerun with a new run id when the harness changes.

Copyable agent prompt:

```text
Run the PunchPress headless Editor fuzz workflow with Bun 1.4.4: first run 100 seeds × 100 steps from a new seed range, preserve the raw ledger and JSONL traces, and report the frozen baseline before any replay. Replay every failure three times from saved actions, minimize reproducible product failures, and reconcile every baseline case as product, duplicate, harness, intermittent, uncertain, or not reproduced. Success requires a human report, complete machine ledger, action/mutation coverage, exact seed plus minimized replay for each distinct finding, and no unreviewed failures; include the artifact paths and observed counts as evidence.
```

The workflow follows the evidence-first and reproducibility principles in [Cursor's prove-it-works guidance](https://github.com/cursor/plugins/blob/main/pstack/skills/principle-prove-it-works/SKILL.md), [Anthropic's agent-eval guidance](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [Anthropic's harness guidance](https://www.anthropic.com/engineering/harness-design-long-running-apps), and [OpenAI's harness-engineering guidance](https://openai.com/index/harness-engineering/). Its seeded action-trace shape is informed by [tldraw's fuzz test support](https://github.com/tldraw/tldraw/tree/main/packages/sync-core/src/test) and [editor test helpers](https://github.com/tldraw/tldraw/tree/main/packages/tldraw/src/test).
