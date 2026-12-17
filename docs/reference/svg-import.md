---
summary: Defines the headless SVG import contract, importSvg options and result, element mapping, naming, placement, and the SvgImportIssue report, plus the putExternalContent entry point.
read_when:
  - changing `packages/engine/src/document/import/svg`, element mapping, imported names, paint or gradient conversion, text or image mapping, or the issue report
  - calling SVG import from a host, server, or agent, or replacing the `svg-text` external content handler
  - debugging imported SVG geometry that shifts, flattens, loses holes, or reports unexpected issues
---

# SVG Import

`importSvg(source, options)` (`@punchpress/engine`) turns SVG text into store
records with no DOM: it parses with `@xmldom/xmldom` and bakes geometry with a
private Paper scope, so a server runs the same code as the editor. The
previously active Paper scope is active again when it returns.

## Entry Points

- `editor.putExternalContent({ type: "svg-text", text, point?, name? })` runs
  the registered handler and resolves to the `SvgImportResult`. The default
  handler imports, uploads new assets through the editor asset store, then
  puts assets (at the uploaded `src`) and nodes in one `editor.run` (one undo
  step, so redo keeps the uploaded `src`), parents the root group to the
  artboard under `point` (else the page), and selects it.
- `editor.registerExternalContentHandler("svg-text", handler | null)` replaces
  the handler (tldraw `registerExternalContentHandler`); `null` makes it a
  no-op.
- Fonts resolve against the editor's installed fonts and host font faces by
  family + weight + style; anything else is reported as `missing-font`.

## Options and Result

- `target`: none keeps SVG user units with the viewport's top-left at 0,0;
  `{ kind: "point" }` centers the bounds of the valid layers on the point;
  `{ kind: "frame", frameId, bounds }` fits the viewport into `bounds` and
  parents the root group to `frameId`. Root percentage sizes resolve against
  the viewBox; an SVG with no viewBox and no positive absolute size fits by
  its drawn content.
- `resolveFont(font)`: host face or null. Without it, fonts are synthesized
  (`Family-Style` PostScript name) and not flagged.
- `limits`: `maxBytes` (64 MB), `maxElements` (50k, counted again through
  `<use>`), `maxDepth` (64). Entity declarations are always refused;
  recoverable XML errors (an undefined `&nbsp;`, kept as literal text) are
  not.
- Result: `records.nodes` (paint order, fractional `index` per parent),
  `records.assets` (`asset:<sha-256 prefix>`, data URL `src`), `fonts`,
  `issues`, and `rootId` (null when nothing was importable). Layers that fail
  the store validators are dropped and reported, and so are assets no kept
  image uses.

## Mapping

| SVG                                                                                                                 | Records                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| root `<svg>`                                                                                                        | group `Imported SVG` (or `name`)                                                                                                            |
| `<g>`, `<a>`, nested `<svg>`, `<symbol>` via `<use>`                                                                | group; transforms baked into children, group transform stays identity                                                                       |
| `<path>`, `<rect>`, `<circle>`, `<ellipse>`, `<line>`, `<polyline>`, `<polygon>`                                    | path node; full matrix baked into contours, transform is the bounds center                                                                  |
| `<text>`, `<tspan>`                                                                                                 | one text node per line; several lines share a group                                                                                         |
| `<textPath>` on a `<path>`                                                                                          | text node with a `circle` warp when the run sits on a circular arc, else an `arch` warp fit through the run's ends and middle               |
| `<image>` base64 PNG/JPEG                                                                                           | image node + asset; `preserveAspectRatio` maps to the frame and base crop box                                                               |
| `<use>`                                                                                                             | the referenced element, in place, with the use's opacity and `display`; a `<symbol>` viewBox fits the use's `width`/`height` (default 100%) |
| `<defs>`, gradients, `<clipPath>`, `<mask>`, `<filter>`, `<marker>`, `<pattern>`, `<title>`, `<desc>`, `<metadata>` | nothing                                                                                                                                     |

- When `preserveAspectRatio="… slice"` hides part of an image, its viewport
  becomes a non-destructive crop. Brush and Eraser stay inside it. A fitted
  image remains writable across its Frame.
- Names prefer `inkscape:label`, `data-name`, `id`, `aria-label`.
- Styles come from presentation attributes and inline `style`; `<style>`
  sheets, wherever they sit, are reported, not applied. A sheet holding only
  `@import` and `@font-face` rules (how Nano Banana 3 loads its Google Fonts)
  loses nothing and is not reported.
- Paint keywords such as `currentColor`, fill rules and stroke caps and joins
  accept mixed case. Gradient IDs remain case-sensitive.
- Color alpha and `fill-opacity`/`stroke-opacity` go to the paint layer;
  element `opacity` to the node. Stroke width scales by the matrix's mean
  scale.
- Linear gradients map start/end onto the node's paint box; 1 stop becomes
  solid, more than 8 are subsampled. User-space percentages are of the
  viewport. Rotated or flipped text keeps its transform, so its gradient maps
  onto the unrotated text box.
- Text: `font-weight` + `font-style` become the subfamily (`Bold Italic`),
  `letter-spacing` becomes `tracking` (1/1000 em), size scales by the matrix.
  Only `text-anchor="middle"` positions exactly; `start`/`end` estimate the
  advance width. `x`/`y`/`dx`/`dy` take units (`em` of the element's font
  size, `%` of the viewport); `x`, `y`, or `dy` after laid text starts a new
  line. `display="none"` and hidden runs in visible text contribute no text.
  Baselines other than alphabetic, set on the text or inherited, are kept
  alphabetic and reported. Keyword values match in any case.
- Text on a path: the run's advance is estimated and laid from
  `startOffset` along the path. A circle warp takes the circle's radius,
  `pathPosition` from the run's middle, `inverted` when glyphs face the
  center, and the letter spacing inside `sweepDeg` (`tracking` 0). Any other
  path, a quadratic headline arc included, gets an arch whose `bend` puts the
  run's middle on the path. Reported as `approximated` `text-path`.
- Coordinates round to three decimals. Paths with no paint are skipped
  silently; zero-extent geometry is reported.

## Issues

`SvgImportIssue` kinds: `unsupported-element` (tag or effect, by location),
`unsupported-paint` (radial gradient or pattern, with its fallback),
`unsupported-image` (by format), `external-image` (never fetched),
`approximated` (`text-position`, `text-baseline`, `text-path`, `skew`, `mixed-run-style`,
`gradient-spread`), `empty-geometry` (including text or images under a
singular transform), `missing-font`, and `invalid` (parse failure, limits,
nothing importable, or a record the store validators reject, which is
dropped). Repeats at one location fold into one
issue with a `count`.
