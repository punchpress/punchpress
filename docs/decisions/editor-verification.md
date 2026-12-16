---
summary: Records why PunchPress pairs a small general editor fuzzer with targeted, agent-designed campaigns.
read_when:
  - deciding whether to expand the general fuzzer or run a targeted campaign
  - choosing which verification tools and regressions to keep in the repository
---

# Editor verification

Status: Accepted
Date: 2026-12-16

## Decision

Keep a small, seeded general fuzzer for broad exploration. Make targeted
campaigns the primary way agents discover editor bugs. Both use the real
editor. The [testing workflow](../operations/testing.md) describes how to
choose a test layer and turn a finding into a regression.

## Why keep both?

A general sweep can stumble into an unexpected sequence and replay it
exactly. For example, canceling a drag across nested groups can restore
the geometry while selecting the wrong layers. Checking selection after
cancellation works across many tools and scenes.

Other failures need a particular setup and an independent prediction.
A click can select a perfectly valid layer hidden behind a mask. More
random clicks cannot reveal that error if the check only asks whether
the selected layer exists.

In a calibration against five historical bugs, the general generator
detected one. Each version ran seeds 973420–973439 with up to 100 actions
per seed. Focused checks detected all five. They were designed around known
failures, so the result illustrates coverage gaps and says little about
the detection rate for unknown bugs.

Building every feature into one generator would require maintaining a
second model of the editor, including browser focus, rendering and save
timing. It could repeat the same mistakes as the product. Rebuilding
everything per investigation would lose reliable replay, minimization
and cheap exploration across features.

## What belongs in the repo?

- **Share** seeded generation, replay, minimization, general invariants and
  helpers for driving and observing the real app. Extend them when several
  investigations need the same capability and a control demonstrates the
  check catches a real failure.
- **Keep local** one-off scene builders, feature-specific predictions,
  historical comparisons and raw traces under ignored `.sync-data/`.
- **Commit** the smallest regression that proves a confirmed bug. Use an
  editor contract for durable behavior and Playwright when browser input
  or rendering is essential. The regression must run from a clean checkout
  without the original campaign.

Judge new coverage by the behavior it can distinguish and the failures it
can reproduce. An operation count alone cannot tell us either.
