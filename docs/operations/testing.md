---
summary: Explains PunchPress test-layer selection across test:for targeting, editor-contract, domain-tagged Playwright E2E, smoke, render, desktop, and performance suites.
read_when:
  - deciding how to verify an editor behavior change
  - targeting unit and browser E2E tests for a changed source file
  - choosing between direct Editor tests, browser interaction tests, and performance benchmarks
  - updating test strategy after architecture or package-script changes
---

# Testing

Use the simplest test layer that can prove the behavior.

| Layer            | Use for                                                                                                                                                                    | Command                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Targeted loop    | Fast unit + E2E lookup for one or more changed files (or current `git diff` via `--git`).                                                                                  | `bun run test:for <path...> --run`                          |
| Editor contract  | Durable editor behavior, document state, geometry invariants, selection, transforms, export, plain TypeScript modules.                                                     | `bun run test:editor`                                       |
| Editor fuzz      | Bounded seeded action sequences across public `Editor` tools, node trees, transforms, history, and save/reopen roundtrips; replay failures from saved actions.             | `bun run fuzz -- --seeds 100 --steps 100`                   |
| Web unit         | Standalone web controls and interaction helpers in apps/web/tests/*.test.ts                                                                                                | `bun run test:web`                                          |
| Render / Desktop | Headless SVG/PNG rendering (`packages/render`) and Electron main/preload handlers (`apps/desktop/src-electron`).                                                           | `bun run test:render`, `bun run test:desktop`               |
| Playwright smoke | Fast cross-subsystem live browser verification across 15 deterministic core journeys (also runs in CI as the parallel `Smoke E2E` job in `.github/workflows/quality.yml`). | `bun run test:smoke`                                        |
| Playwright E2E   | Pointer wiring, keyboard focus, DOM geometry, overlays, browser APIs, GUI command routing.                                                                                 | `bun run test:e2e -- --grep @<domain>`                      |
| Performance      | Timing helper coverage, repeatable browser/desktop measurements of interaction cost, benchmark artifacts, and traces.                                                      | `bun run test:performance:unit`, `bun run test:performance` |

## Fast Refactoring Loop

1. **Targeted unit tests:** Run `bun run test:for <path...> --run` (or `bun run test:for --git --run`, `--json` for structured output). It traces direct and reverse imports, narrows package-barrel fanout (`@punchpress/engine`, `@punchpress/punch-schema`, `@punchpress/store`) via exported symbols and domain tokens, and prints the matching E2E `--grep` command.
2. **Live browser proof:** Run the domain E2E command printed by `test:for` (for example `bun run test:e2e -- --grep @text`) or run `bun run test:smoke` for fast cross-subsystem browser verification.
3. **Full mechanical gate:** Run `bun run verify` before opening a PR or declaring work done.

## Editor Contract (Default)

Editor-contract tests run with `bun:test` against `Editor` or plain TypeScript modules without launching a browser.

- **Use for:** document load/save/schema behavior, selection, grouping, ordering, visibility, history, geometry, hit behavior, transform math, export invariants, node/tool commands, and headless platform adapter logic.
- **Shape:** construct editor state or load a canonical `.svg`/snapshot fixture, execute real editor commands, and assert through `getDebugDump()` or the public API.
- **Do not use for:** pointer routing, keyboard focus, DOM overlay alignment, or browser-only APIs.

## Playwright (Browser Truth)

Use Playwright only when the real browser path is part of the contract.

- **Use for:** pointer interaction wiring, keyboard shortcuts and focus, GUI-to-editor command routing, browser-only APIs, overlay alignment, handle placement, and visible geometry.
- **Rules:** assert against visible surfaces users interact with (overlay boxes, guides, handles, rows, menus, rendered artwork); reproduce interaction bugs through the real user path before fixing; do not spend Playwright tests on broad editor logic already provable through `Editor`.
- **Mandatory domain tagging:** Every `*.spec.ts` under `apps/web/tests/e2e/` must carry at least one `@<domain>` tag via Playwright's `{ tag: [...] }` option (enforced by `scripts/test-for/test-for.test.ts` inside `bun run verify`).

| Tag           | Coverage                                                                                      | Command                                  |
| ------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `@smoke`      | 15 fast, deterministic core journeys spanning canvas, SVG, text/warp, vector, layers, chrome. | `bun run test:smoke`                     |
| `@text`       | Text tool, editing, fonts, caret, character adjustments, arch/wave/circle/slant warps.        | `bun run test:e2e -- --grep @text`       |
| `@vector`     | Pen tool, node tool, path editing, shapes, corners, boolean ops, compound paths, SVG import.  | `bun run test:e2e -- --grep @vector`     |
| `@raster`     | Brush, eraser, presets, image nodes, pixel selection, masks, crop, Canvas2D raster surfaces.  | `bun run test:e2e -- --grep @raster`     |
| `@selection`  | Pointer tool, marquee, hover, groups, drill-in, transform, resize, rotate, snapping, cursors. | `bun run test:e2e -- --grep @selection`  |
| `@appearance` | Fills, strokes, gradients, color picker, effects, drop shadow, properties panel.              | `bun run test:e2e -- --grep @appearance` |
| `@layers`     | Layers panel layout, ordering, visibility, duplicate, alt-drag, layer context menus.          | `bun run test:e2e -- --grep @layers`     |
| `@workspace`  | Documents, artboards, export, workspace tabs, clipboard, undo/redo, viewport, zoom, chrome.   | `bun run test:e2e -- --grep @workspace`  |
| `@comments`   | Comment tool, pinned threads, region drags, resolve/hide interactions.                        | `bun run test:e2e -- --grep @comments`   |
| `@sync`       | Live sync rooms, multi-client convergence, agent presence, raster checkpoints.                | `bun run test:e2e -- --grep @sync`       |
| `@embed`      | Embed host isolation (`apps/web/tests/e2e-embed/`).                                           | `bun run test:e2e:embed`                 |

## Performance Tests

Keep timing tests (frame aggregation, slow-frame diagnostics, benchmark runners, span-budget helpers) in the performance layer even when they are fast Bun unit tests. For full commands and trace workflows, see [Performance](performance.md).

## On-demand cross-tool verification

Use [Editor fuzzing](editor-fuzzing.md) to explore headless state transitions and [Recorded scenarios](recorded-scenarios.md) to verify interactions in the browser. Both run outside the regular verification gate.

## Commands

```bash
bun run test:for <path...> --run
bun run test:for --git --json
bun test apps/web/tests/editor-contract/<file>.test.ts
bun run verify
bun run test:editor
bun run test:editor:watch
bun run fuzz -- --seed-start 1 --seeds 10 --steps 50
bun run test:render
bun run test:desktop
bun run playwright:install
bun run test:smoke
bun run test:e2e -- --grep @text
bun run test:e2e
bun run test:e2e:headed
bun run test:e2e:ui
bun run test:e2e:embed
bun run test:performance:unit
```
