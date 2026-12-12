---
summary: Explains PunchPress test-layer selection across editor-contract, Playwright, render, desktop, and performance suites.
read_when:
  - deciding how to verify an editor behavior change
  - choosing between direct Editor tests, browser interaction tests, and performance benchmarks
  - updating test strategy after architecture or package-script changes
---

# Testing

Use the simplest test layer that can prove the behavior.

| Layer            | Use for                                                                                                                | Command                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Editor contract  | Durable editor behavior, document state, geometry invariants, selection, transforms, export, plain TypeScript modules. | `bun run test:editor`                                       |
| Render / Desktop | Headless SVG/PNG rendering (`packages/render`) and Electron main/preload handlers (`apps/desktop/src-electron`).       | `bun run test:render`, `bun test apps/desktop/src-electron` |
| Playwright       | Pointer wiring, keyboard focus, DOM geometry, overlays, browser APIs, GUI command routing.                             | `bun run test:e2e`                                          |
| Performance      | Timing helper coverage, repeatable browser/desktop measurements of interaction cost, benchmark artifacts, and traces.  | `bun run test:performance:unit`, `bun run test:performance` |

## Editor Contract (Default)

Editor-contract tests run with `bun:test` against `Editor` or plain TypeScript modules without launching a browser.

- **Use for:** document load/save/schema behavior, selection, grouping, ordering, visibility, history, geometry, hit behavior, transform math, export invariants, node/tool commands, and headless platform adapter logic.
- **Shape:** construct editor state or load a canonical `.svg`/snapshot fixture, execute real editor commands, and assert through `getDebugDump()` or the public API.
- **Do not use for:** pointer routing, keyboard focus, DOM overlay alignment, or browser-only APIs.

## Playwright (Browser Truth)

Use Playwright only when the real browser path is part of the contract.

- **Use for:** pointer interaction wiring, keyboard shortcuts and focus, GUI-to-editor command routing, browser-only APIs, overlay alignment, handle placement, and visible geometry.
- **Rules:** assert against visible surfaces users interact with (overlay boxes, guides, handles, rows, menus, rendered artwork); reproduce interaction bugs through the real user path before fixing; do not spend Playwright tests on broad editor logic already provable through `Editor`.

## Performance Tests

Keep timing tests (frame aggregation, slow-frame diagnostics, benchmark runners, span-budget helpers) in the performance layer even when they are fast Bun unit tests. For full commands and trace workflows, see [Performance](performance.md).

## Commands

```bash
bun test apps/web/tests/editor-contract/<file>.test.ts
bun run test:editor
bun run test:editor:watch
bun run test:render
bun test apps/desktop/src-electron
bun run playwright:install
bun run test:e2e
bun run test:e2e:headed
bun run test:e2e:ui
bun run test:performance:unit
```
