# PunchPress Architecture

PunchPress is a headless vector/raster design engine with declarative UI shells.
Durable state, geometry, tools, history, and export live in the engine. React
and Electron project that state and connect it to the platform.

## Packages

Package dependencies flow strictly downward. Cycles are forbidden.

| Package                 | Depends on                                                              | Owns                                                                           | Must not                                                                                 |
| ----------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `packages/store`        | nothing                                                                 | Reactive record store, diffs, queries                                          | Any external dependency, DOM, React                                                      |
| `packages/punch-schema` | `store`                                                                 | Records, `punch:*` SVG codecs, `punchpress.json` manifest, clipboard codecs    | DOM, React, Paper.js, Electron                                                           |
| `packages/sync-core`    | `store`                                                                 | Live-sync rooms, protocol, and client                                          | React, Electron                                                                          |
| `packages/engine`       | `punch-schema`, `store`                                                 | Headless `Editor`, node capabilities, tools, Paper.js geometry, SVG/PNG export | React. DOM layout reads for node geometry. Browser APIs need a guard so it runs headless |
| `packages/render`       | `engine`, `punch-schema`                                                | Headless Chromium rendering and CLI export                                     | React, Electron                                                                          |
| `packages/agent`        | `engine`, `punch-schema`, `store`, `sync-core`                          | The MCP tools agents use to read and edit a document                           | React, Electron                                                                          |
| `packages/react`        | bundles `apps/web/src/embed`                                            | The published embeddable `<PunchPressEditor>`                                  | Electron                                                                                 |
| `packages/desktop-ipc`  | no workspace package                                                    | The one typed IPC contract between the Electron main process and the renderer  | DOM, React, Electron                                                                     |
| `apps/web`              | `agent`, `desktop-ipc`, `engine`, `punch-schema`, `render`, `sync-core` | The React editor                                                               | Electron imports                                                                         |
| `apps/desktop`          | `desktop-ipc`                                                           | Native menus, files, local fonts, updater, window lifecycle                    | Reaching into the renderer except over IPC                                               |
| `apps/sync-server`      | `agent`, `engine`, `punch-schema`, `sync-core`                          | Reference live-sync host with uploads and MCP                                  | React, Electron                                                                          |

## Inside `apps/web/src`

| Folder                                     | Owns                                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `editor-react/`, `platform/`, `workspace/` | The React bridge (`useEditor`, `useEditorValue`), effects and subscriptions, browser and Electron adapters, workspace tabs |
| `components/`                              | The UI. No `useEffect` outside `ui/`, no `paper` import, and only type imports from `@punchpress/engine`                   |

## Inside `packages/engine/src`

Nine domains, each a folder with one public `index.ts`:

| Domain           | Owns                                                                           |
| ---------------- | ------------------------------------------------------------------------------ |
| `appearance/`    | Fills, strokes, effects, blend modes, masks, clip groups                       |
| `nodes/`         | `NodeCapabilities` per node type, the node tree, the render tree               |
| `viewport/`      | Camera, zoom, pan, culling, coordinate conversion                              |
| `raster/`        | Raster contracts, brush strokes, crop, resize, pixel selection                 |
| `selection/`     | Selection state, hit testing, snapping, transform sessions                     |
| `document/`      | `.design` files, SVG import and export, clipboard, workspace manifest          |
| `collaboration/` | Live sync bindings, presence, comments                                         |
| `history/`       | Undo marks, squashing, patches                                                 |
| `tools/`         | Pointer, hand, pen, node, text, shape, brush, eraser and pixel-selection tools |

The Canvas2D surfaces that hold live pixels are in `apps/web/src/platform/raster`.
The engine sees them only through the contracts in `raster/`.

Imports between domains, types included, go through the other domain's
`index.ts`. Runtime imports must also stay free of cycles. The order today,
bottom to top:

```
appearance → nodes → viewport → raster → selection → document → collaboration → history → tools
```

`editor.ts` is a thin root with one readonly facet per domain. Files beside it
hold its setup, its types, and small helpers with no domain.

## Rules lint enforces

`bun run verify` fails when one of these breaks:

- **Strict TypeScript** in every package, app, and `scripts/`. The web and
  desktop tests aren't typechecked.
- **300 lines per product source file** (`scripts/source-size-policy.json`).
- **Domain and process boundaries:** `no-cross-domain-internals`,
  `check-engine-domain-graph.ts`, `no-cross-process-imports`,
  `no-react-in-engine`, `no-engine-runtime-in-components`,
  `no-paper-in-components`, `no-use-effect-in-components`.
- **No comments in product code** (`no-comments`). Say it with names, types, and
  small functions. The one exception is a single `// WARNING:` line for a trap
  the code can't show, such as a browser or vendor quirk, saying what breaks
  without it.
- **World bounds for canvas geometry** (`no-engine-frame-geometry`). See
  [Node render contract](docs/decisions/node-render-contract.md).
- **A domain tag on every e2e spec** (`require-e2e-domain-tag`).
- **No faked tests** (Landmines), and a reason on every suppression
  (`require-suppression-reason`).

`apps/web/src/components/ui` and `examples` are not linted yet.

## One behavior path

The UI, contract tests, CLI renderers, and AI agents all go through the same
`Editor` commands and queries. Test durable behavior there, without a browser.
