# PunchPress Agent Guide

PunchPress is a Bun-workspace monorepo for an AI-native Print on Demand design
editor (`packages/store`, `packages/punch-schema`, `packages/engine`,
`packages/render`, `apps/web`, `apps/desktop`).

Read [ARCHITECTURE.md](ARCHITECTURE.md) for the layer DAG, invariants, and
active migration debt. Run `bun run docs:list` before non-trivial changes to
route yourself to the owning product, internals, reference, or ADR doc.

## Fast Refactoring Loop & Verification Commands

Default to [focused tests](docs/operations/testing.md). For stateful changes,
follow the edit to the code that uses its result. Look for two cases it
could treat alike that should behave differently. Check the smallest example
and what the user sees next. Run a [targeted fuzz campaign](docs/operations/editor-fuzzing.md)
only if a meaningful failure still depends on combinations a few examples
would miss. Force that interaction and vary only the relevant inputs. Stop
after one clean pilot unless a distinct risk remains.
Reuse or extend shared verifiers when the same check helps across campaigns.
Keep one-off probes local and commit focused regressions for confirmed bugs.

```bash
# 1. Identify & run targeted unit tests (or pass --git / --json)
bun run test:for <path...> --run

# 2. Fast live browser proof (domain-tagged E2E or 0%-flake smoke suite)
bun run test:e2e -- --grep @<domain>
bun run test:smoke

# 3. Single canonical static + unit verification gate (run before PR / done)
bun run verify

# Individual fast gates, single test file, & performance benchmarks
bun test apps/web/tests/editor-contract/<file>.test.ts
bun run docs:check && bun run lint && bun run typecheck
bun run test:lint-plugin && bun run test:scripts && bun run test:editor && bun run test:render && bun run test:desktop
bun run test:e2e
bun run perf --list --json && bun run perf:json <benchmark-id>
```

## Execution & Verification Contract

- **End-state over legacy shims.** This is an active work-in-progress codebase;
  do not keep compatibility layers, fallback paths, or dead re-exports unless
  still actively required.
- **No ordinary code comments.** Follow the `/no-comments` rule in
  [ARCHITECTURE.md](ARCHITECTURE.md), mechanically enforced by
  `oxlint-plugin-punchpress`: express intent through clear names, types, and
  small cohesive modules rather than inline prose.
- **Never weaken tests to fake a pass.** Fix the underlying code or update a test
  only when the product contract genuinely changed. Prefer reproducing
  failing-then-passing regression tests for bug fixes.
- **Put durable behavior in the engine.** Test editor contracts in
  `apps/web/tests/editor-contract/`; reserve Playwright (`test:e2e`) for real
  browser wiring that cannot be proven headlessly.
- **Cap noisy output.** Pipe verbose test/build commands through `tail` or filter
  to one test file so context stays focused.
- **Keep docs synchronized.** Update the owning doc under `docs/` in the same
  change whenever a product contract, file format, or boundary changes. For UI
  primitives and styling tokens, see [.design/guidelines.md](.design/guidelines.md).
- **Zero-trust verification.** Do not claim success until `bun run verify`
  (docs, Ultracite/Oxlint/Oxfmt/Landmines, `oxlint-plugin-punchpress`, source
  size, typecheck, and unit/contract suites) passes in this checkout.

## Releases & Commits

- **Releases:** Follow [docs/operations/releases.md](docs/operations/releases.md).
  When asked to `do a version bump`, follow
  [docs/operations/version-bumps.md](docs/operations/version-bumps.md) and keep
  `CHANGELOG.md`, `apps/desktop/package.json`, and `apps/web/package.json` in
  sync using end-user product language.
- **Commits:** Conventional Commit style (`feat:`, `fix:`, `docs:`, `chore:`,
  `refactor:`).
