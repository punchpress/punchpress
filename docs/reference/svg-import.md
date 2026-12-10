---
summary: Defines the headless SVG import contract, importSvg options and result, element mapping, naming, placement, and the SvgImportIssue report, plus the putExternalContent entry point.
read_when:
  - changing `packages/engine/src/import/svg`, element mapping, imported names, paint or gradient conversion, text or image mapping, or the issue report
  - calling SVG import from a host, server, or agent, or replacing the `svg-text` external content handler
  - debugging imported SVG geometry that shifts, flattens, loses holes, or reports unexpected issues
---

# SVG Import

`importSvg(source, options)` (`@punchpress/engine`) turns SVG text into store
records with no DOM: it parses with `@xmldom/xmldom` and bakes geometry with a
private Paper scope, so a server runs the same code as the editor.

## Entry Points

- `editor.putExternalContent({ type: "svg-text", text, point?, name? })` runs
  the registered handler and resolves to the `SvgImportResult`. The default
  handler imports, puts assets and nodes in one `editor.run` (one undo step),
  parents the root group to the artboard under `point` (else the page), selects
  it, and uploads new assets through the editor asset store.
- `editor.registerExternalContentHandler("svg-text", handler | null)` replaces
  the handler (tldraw `registerExternalContentHandler`); `null` makes it a
  no-op.
- Fonts resolve against the editor's installed fonts and host font faces by
  family + weight + style; anything else is reported as `missing-font`.

## Options and Result

- `target`: none keeps SVG user units with the viewport's top-left at 0,0;
  `{ kind: "point" }` centers the content bounds on the point;
  `{ kind: "frame", frameId, bounds }` fits the viewport into `bounds` and
  parents the root group to `frameId`.
- `resolveFont(font)`: host face or null. Without it, fonts are synthesized
  (`Family-Style` PostScript name) and not flagged.
- `limits`: `maxBytes` (64 MB), `maxElements` (50k, counted again through
  `<use>`), `maxDepth` (64). Entity declarations are always refused.
- Result: `records.nodes` (paint order, fractional `index` per parent),
  `records.assets` (`asset:<sha-256 prefix>`, data URL `src`), `fonts`,
  `issues`, and `rootId` (null when nothing was importable).

## Mapping

| SVG | Records |
| --- | --- |
| root `<svg>` | group `Imported SVG` (or `name`) |
| `<g>`, `<a>`, nested `<svg>`, `<symbol>` via `<use>` | group; transforms baked into children, group transform stays identity |
| `<path>`, `<rect>`, `<circle>`, `<ellipse>`, `<line>`, `<polyline>`, `<polygon>` | path node; full matrix baked into contours, transform is the bounds center |
| `<text>`, `<tspan>` | one text node per line; several lines share a group |
| `<image>` base64 PNG/JPEG | image node + asset; `preserveAspectRatio` maps to the frame and base crop box |
| `<use>` | the referenced element, in place |
| `<defs>`, gradients, `<clipPath>`, `<mask>`, `<filter>`, `<marker>`, `<pattern>`, `<title>`, `<desc>`, `<metadata>` | nothing |

- Names prefer `inkscape:label`, `data-name`, `id`, `aria-label`.
- Styles come from presentation attributes and inline `style`; `<style>`
  sheets are reported, not applied.
- Color alpha and `fill-opacity`/`stroke-opacity` go to the paint layer;
  element `opacity` to the node. Stroke width scales by the matrix's mean
  scale.
- Linear gradients map start/end onto the node's paint box; 1 stop becomes
  solid, more than 8 are subsampled.
- Text: `font-weight` + `font-style` become the subfamily (`Bold Italic`),
  `letter-spacing` becomes `tracking` (1/1000 em), size scales by the matrix.
  Only `text-anchor="middle"` positions exactly; `start`/`end` estimate the
  advance width.
- Coordinates round to three decimals. Paths with no paint are skipped
  silently; zero-extent geometry is reported.

## Issues

`SvgImportIssue` kinds: `unsupported-element` (tag or effect, by location),
`unsupported-paint` (radial gradient or pattern, with its fallback),
`unsupported-image` (by format), `external-image` (never fetched),
`approximated` (`text-position`, `skew`, `mixed-run-style`,
`gradient-spread`), `empty-geometry`, `missing-font`, and `invalid` (parse
failure, limits, nothing importable). Repeats at one location fold into one
issue with a `count`.
