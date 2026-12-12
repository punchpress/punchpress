---
summary: PunchPress docs map for product contracts, internals, reference lookups, operations runbooks, and architecture decisions.
read_when:
  - joining PunchPress development
  - choosing which docs to read before changing editor behavior
  - changing product behavior, editor systems, document schema, operations, or architecture decisions
---

# PunchPress Docs

PunchPress is an AI-native design editor for Print on Demand artwork. For the
package DAG, target vertical engine domains, and mechanically enforced
invariants, start with [ARCHITECTURE.md](../ARCHITECTURE.md).

## Start Here

| Task                                    | Read                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------- |
| Package DAG, invariants, migration debt | [ARCHITECTURE.md](../ARCHITECTURE.md)                                      |
| Understand product behavior             | [Product docs](product/README.md)                                          |
| Understand editor internals & hot paths | [Internals](internals/README.md)                                           |
| Look up exact schemas, APIs, shortcuts  | [Reference](reference/README.md)                                           |
| Change the saved document format        | [Punch format](reference/punch-format.md)                                  |
| Run tests or performance benchmarks     | [Testing](operations/testing.md), [Performance](operations/performance.md) |
| Change UI primitives or styling tokens  | [Design guidelines](../.design/guidelines.md)                              |
| Ship a desktop release                  | [Releases](operations/releases.md)                                         |
| Review architecture tradeoffs           | [Decisions](decisions/README.md)                                           |
| Add, move, or retire docs               | [Docs policy](docs-policy.md)                                              |

## Sections

- **[Product](product/README.md)** — User-facing behavior contracts:
  [Documents, workspace & desktop](product/documents-and-workspace.md),
  [Canvas, tools, selection & transforms](product/canvas-and-tools.md),
  [Artboards](product/artboards.md),
  [Layers & nodes](product/layers-and-nodes.md),
  [Appearance & masks](product/appearance-and-masks.md),
  [Text & warping](product/text.md),
  [Fonts](product/fonts.md),
  [Vector, paths & SVG import](product/vector-and-paths.md),
  [Shapes](product/shapes.md),
  [Images, raster editing & pixel selection](product/images-and-raster.md),
  [Panels & command menu](product/panels-and-commands.md),
  [Performance, HUD & benchmarks](product/performance.md),
  [Collaboration](product/collaboration.md).
- **[Internals](internals/README.md)** — Non-obvious ownership and invariants:
  [Store & history](internals/store-and-history.md),
  [Live sync](internals/sync.md),
  [Infinite canvas](internals/infinite-canvas.md),
  [Mask compositor](internals/mask-compositor.md),
  [Font loading](internals/font-loading.md),
  [Raster runtime](internals/raster-runtime.md),
  [Document, clipboard & export](internals/document-and-export.md),
  [Overlays & interaction](internals/overlays-and-interaction.md),
  [React bindings, workspace & platform](internals/react-and-platform.md).
- **[Reference](reference/README.md)** — Exact lookup contracts:
  [Punch format](reference/punch-format.md),
  [Editor API](reference/editor-api.md),
  [Embedding](reference/embedding.md),
  [Geometry, coordinates & cursors](reference/geometry-and-coordinates.md),
  [Keyboard shortcuts & commands](reference/keyboard-shortcuts.md),
  [Raster engine contracts](reference/raster-engine-contracts.md),
  [SVG import](reference/svg-import.md),
  [SVG export & render](reference/svg-export.md),
  [Performance tests](reference/performance-tests.md).
- **[Operations](operations/README.md)** — Maintainer runbooks:
  [Development](operations/development.md),
  [Testing](operations/testing.md),
  [Performance](operations/performance.md),
  [Releases](operations/releases.md),
  [Desktop releases](operations/desktop-releases.md),
  [Version bumps](operations/version-bumps.md).
- **[Decisions](decisions/README.md)** — Durable ADRs:
  [Appearance stack](decisions/appearance-stack.md),
  [Canvas cursor behavior](decisions/canvas-cursor-behavior.md),
  [Group rotation overlay](decisions/group-rotation-overlay.md),
  [Interaction ownership boundary](decisions/interaction-ownership-boundary.md),
  [Interaction render hot path](decisions/interaction-render-hot-path.md),
  [Node render contract](decisions/node-render-contract.md),
  [Resident Canvas2D Raster surface](decisions/raster-resident-canvas-surface.md),
  [Transform interaction model](decisions/transform-interaction-model.md),
  [Vector render surface pipeline](decisions/vector-render-surface-pipeline.md).

Every Markdown file under `docs/` carries `summary` and `read_when` YAML
frontmatter, mechanically verified by `bun run docs:check` and indexed by
`bun run docs:list`.
