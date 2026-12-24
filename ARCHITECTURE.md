# PunchPress Architecture

PunchPress is a headless vector/raster design engine with declarative UI shells.
All durable state, geometry, tool state machines, history, and export live in the
engine; React and Electron are thin projection and platform boundaries.

## Package & Layer DAG

Dependencies flow strictly downward. Cycles and upward imports are forbidden.

| Layer                                                 | Depends On                              | Owns                                                                                                                                                             | Forbidden                                                                                           |
| ----------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `packages/store`                                      | _(none)_                                | Reactive record store, diffs, queries                                                                                                                            | Any external dep, DOM, React                                                                        |
| `packages/punch-schema`                               | `store`                                 | Canonical records, `punch:*` SVG codecs, `punchpress.json` manifest, clipboard codecs                                                                            | DOM, React, Paper.js, Electron                                                                      |
| `packages/engine`                                     | `punch-schema`, `store`                 | Headless `Editor`, typed `NodeUtil` / `NodeCapabilities` polymorphism, `StateNode` tools, Paper.js geometry, SVG/PNG export                                      | **0 React imports**, DOM layout coupling                                                            |
| `packages/render`                                     | `engine`, `punch-schema`                | Headless Canvas2D/SVG rendering and CLI export                                                                                                                   | React, Electron                                                                                     |
| `packages/desktop-ipc`                                | _(none)_                                | Single shared typed Electron IPC contract (`DesktopInvokeContract`, `DesktopSendContract`, `DesktopEventContract`, `PunchPressDesktopBridge`, channel constants) | Runtime dependencies, DOM, React, Electron                                                          |
| `apps/web/src/editor-react` & `apps/web/src/platform` | `engine`, `desktop-ipc`                 | React bridge (`useEditor`, `useEditorValue`), browser/Electron platform adapters, **the only home for `useEffect`, DOM listeners, and Electron IPC bridges**     | Domain math, tool state machines                                                                    |
| `apps/web/src/components`                             | `editor-react`                          | Declarative UI projection (`canvas/`, `panels/`, `ui/`)                                                                                                          | **0 `paper` imports, 0 tool state machines, 0 `useEffect`, 0 `@punchpress/engine` runtime imports** |
| `apps/desktop/src-electron`                           | `desktop-ipc` ↔ `apps/web/src/platform` | Native menus, filesystem, local fonts, auto-updater, window lifecycle                                                                                            | Direct renderer state access, untyped IPC channels                                                  |

Auxiliary packages (`packages/sync-core`, `packages/react`, `packages/agent`,
`apps/sync-server`) sit alongside the same DAG: sync and agent protocol layers
depend on `store`/`punch-schema`/`engine` and never pull React or Electron inward.

## Target Engine Domain Layout

`packages/engine/src/` converges from horizontal utility folders into 9 cohesive
vertical domains:

- `nodes/` — Typed `NodeUtil` / `NodeCapabilities` implementations (`artboard`, `group`, `text`, `shape`, `path`, `vector`, `image`).
- `tools/` — Hierarchical `StateNode` tool state machines (`select`, `hand`, `pen`, `node`, `text`, `shape`, `brush`, `eraser`, `crop`, pixel selection).
- `document/` — native `.design` archive mapping, `punch:*` SVG serialization/hydration, workspace manifest, SVG/image import, SVG/PNG export, clipboard.
- `selection/` — Selection state, hit testing, spatial queries, snapping, transform sessions.
- `appearance/` — Ordered fills/strokes/drop-shadows, blend modes, effects, masks, clip groups.
- `raster/` — Finite resident Canvas2D raster runtime, brush/eraser execution, pixel-selection masks, patch history.
- `viewport/` — Infinite canvas camera, zoom/pan, culling, coordinate conversion.
- `collaboration/` — Live sync bindings, presence, comments.
- `history/` — Structured undo/redo marks, squashing, transactional patches.

Cross-domain imports must target only the peer domain's public barrel
(`packages/engine/src/<domain>/index.ts`, enforced by
`punchpress/no-cross-domain-internals`), and runtime imports across the 9
domains form a cycle-free DAG (enforced by
`scripts/check-engine-domain-graph.ts`, ordered bottom → top):

```
appearance → nodes → viewport → raster → selection → document → collaboration → history → tools
```

Shared zero-domain leaf utilities (`constants.ts`, `math.ts`, `affine-matrix.ts`,
`headless-paper-compiler.ts`, `perf-hooks.ts`, `perf-labels.ts`) live at the
`packages/engine/src/` root alongside the thin `editor.ts` coordinator.

## Core Invariants (Mechanically Enforced)

1. **Strict TypeScript everywhere.** `strict: true` is enforced across all 11
   workspaces (`packages/*`, `apps/*`).
2. **Thin root, deep modules.** Every product source file is capped at 300 LoC
   (`scripts/source-size-policy.json`). `Editor` is a thin zero-mixin root
   coordinator exposing 9 typed readonly domain facets (`appearance`,
   `collaboration`, `document`, `history`, `nodes`, `raster`, `selection`,
   `tools`, `viewport`) and `NodeUtil` polymorphism—not a god class or
   `switch (node.type)` sprawl.
3. **No ordinary code comments in product code.** Do not write prose comments
   explaining _what_ or _why_ in implementation files; rename identifiers, tighten
   types, or split functions so the code is self-evident. The one exception is a
   single `// WARNING:` line for a trap the code can't show, such as a browser
   or vendor quirk, saying what breaks without it.
4. **Evidence before confidence.** Every change is verified by compiler
   (`typecheck`), boundary lint (`check`), doc integrity (`docs:check`), targeted
   unit/contract tests, and real browser or Electron E2E proof when UI or runtime
   wiring changes.
5. **Single behavior path.** GUI interactions, contract tests, CLI renderers, and
   AI agents converge on the same `Editor` command and query surface.
6. **Vertical engine domain boundaries & cycle-free DAG.** Cross-domain imports
   inside `packages/engine/src/<domain>/**` must go exclusively through the
   target domain's public barrel (`punchpress/no-cross-domain-internals`), and
   runtime imports across the 9 domains must stay cycle-free
   (`scripts/check-engine-domain-graph.ts`).

## Completed Architecture Overhaul & Unconditional Enforcement

All Phases 1–3 architecture overhaul targets are complete and enforced unconditionally with no ratchet files or per-file exception allowlists:

- **TypeScript strictness:** **11 of 11 workspaces `strict: true`** — all 11 workspaces (`packages/store`, `packages/sync-core`, `packages/punch-schema`, `packages/desktop-ipc`, `packages/engine`, `packages/render`, `packages/agent`, `packages/react`, `apps/web`, `apps/desktop`, `apps/sync-server`) enforce `strict: true` and are wired into root `bun run typecheck`.
- **Typed Electron IPC boundary (`@punchpress/desktop-ipc`):** `packages/desktop-ipc` owns the single shared typed IPC contract between `apps/desktop/src-electron` and `apps/web/src/platform`.
- **Vertical engine domains:** `packages/engine/src/` is organized into 9 vertical domains (`nodes/`, `tools/`, `document/`, `selection/`, `appearance/`, `raster/`, `viewport/`, `collaboration/`, `history/`).
- **Thin zero-mixin 9-facet `Editor` root:** `packages/engine/src/editor.ts` is a pure thin root class (≤ 300 LoC, zero prototype mixins) exposing the 9 typed readonly domain facets (`appearance`, `collaboration`, `document`, `history`, `nodes`, `raster`, `selection`, `tools`, `viewport`) plus its small core lifecycle surface, and `packages/engine/src/index.ts` is a slim barrel (≤ 300 LoC) re-exporting from the 9 domain `index.ts` entrypoints.
- **Paper.js in UI layer (`punchpress/no-paper-in-components`):** unconditionally forbidden across `apps/web/src/components/` — the Paper.js vector-path editing subsystem lives in `packages/engine/src/tools/vector-path/`.
- **Scattered React effects (`punchpress/no-use-effect-in-components`):** unconditionally forbidden across `apps/web/src/components/` — all React effects and DOM/editor subscriptions live in `apps/web/src/editor-react/` and `apps/web/src/platform/`.
- **Type-only engine seam in UI components (`punchpress/no-engine-runtime-in-components`):** unconditionally forbids runtime value imports and re-exports from `@punchpress/engine` (and `@punchpress/engine/*`) across `apps/web/src/components/` — components may use `import type` / `export type` from `@punchpress/engine` and route all runtime behavior through `Editor` methods/queries, `apps/web/src/editor-react/`, `apps/web/src/performance/`, or `apps/web/src/platform/`.
- **Source size policy (`scripts/check-source-size.ts`):** unconditionally enforces the flat 300-line cap in `scripts/source-size-policy.json` across all product source files with no per-file ceilings or named exceptions.
- **Product code comments (`punchpress/no-comments`):** forbids comments in product source files, except one-line `// WARNING:` traps.
- **Landmines (`@interfere/landmines`):** unconditionally enforced across the repository with no allowlist or legacy test-double overrides.
