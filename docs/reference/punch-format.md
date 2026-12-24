---
summary: Defines PunchPress persistence formats (dual-layer editable SVG, plain-folder workspaces, record store schema, schema versioning/migrations, clipboard payloads, and validation rules).
read_when:
  - changing `packages/punch-schema/src/file-format.ts`, `svg-node-attributes.ts`, `workspace-manifest.ts`, record migrations, or clipboard codecs
  - adding a node type, record type, migration sequence, or persisted field
  - debugging save/load errors, "saved by a newer version" errors, round-trip drift, or paste precedence
---

# Punch Format

New canvases save as [Design v1](https://github.com/punchpress/design-format).
The ZIP contains `design.json`, editable SVGs under `frames/`, shared
`assets/` and `fonts/`, and an optional `preview.png` for the cover frame.
Loose layers use the manifest pasteboard. PunchPress carries comments on that
SVG using `punch:comments`. Archive paths are resolved within the document.

When frames and loose layers interleave, the pasteboard SVG in a Design or
folder workspace records their bottom-to-top order in `punch:root-order`.
Each space-separated `frame` or `layer` takes the next frame from the manifest
or the next loose layer from the SVG. Missing or incompatible metadata
leaves frames first and loose layers on top.

PunchPress also reads and writes **dual-layer editable SVGs** (standard SVG visuals
with inline `punch:*` attributes in the `https://punchpress.app/ns/1` namespace)
and **plain-folder workspaces** (`punchpress.json`, `<frame>.svg`, optional
`pasteboard.svg`, SHA-256 deduplicated `assets/` and `fonts/`, and optional
`comments.json`).

Layer names, locks and color labels travel with node records as `name`,
`locked` and `layerColor`. Editable SVG uses `punch:name`, `punch:locked`
and `punch:layer-color`. Frame roots keep their frame name and lock attributes.
Color labels are optional and accept red, orange, yellow, green, blue or purple.
Blend mode and an image's alpha lock use `punch:blend` and `punch:alpha-locked`.
An unnamed text, path or shape retains its automatic display label.

In memory, scratchpad storage, sync rooms, clipboard, and headless benchmarks
use a canonical serialized record store (`PunchSnapshot` / `PunchFile`, modeled
on tldraw's store snapshots). Store schema versioning is in
[Schema Versioning & Migrations](#schema-versioning--migrations) below.

| Constant                                          | Value                         |
| ------------------------------------------------- | ----------------------------- |
| Design document extension                         | `.design`                     |
| Editable SVG extension                            | `.svg`                        |
| Editable SVG MIME type                            | `image/svg+xml`               |
| `PUNCH_SVG_NAMESPACE`                             | `https://punchpress.app/ns/1` |
| `PUNCH_SVG_FORMAT_VERSION`                        | `1`                           |
| `PUNCH_WORKSPACE_FILE_NAME`                       | `punchpress.json`             |
| `PUNCH_WORKSPACE_SCHEMA`                          | `punchpress/workspace@1`      |
| `PUNCH_FILE_FORMAT_VERSION` (store snapshot JSON) | `1`                           |
| Store `schemaVersion`                             | `2`                           |
| Root parent id                                    | `root`                        |
| Default basename                                  | `untitled-design`             |

## Storage Layouts

- **Standalone editable SVG (`<name>.svg`).** Standard SVG markup paired with
  `punch:*` attributes on each node element (`punch:format="1"` on `<svg>`).
  Single-frame documents carry frame metadata directly on `<svg>`; comments
  serialize in `punch:comments`. Raster payloads inline as data URLs.
- **Plain-folder workspace.** Contains `punchpress.json` (frame list, titles,
  canvas coordinates, and manifest schema `punchpress/workspace@1`), one
  `<frame>.svg` per frame, optional `pasteboard.svg` for loose root nodes,
  SHA-256 deduplicated `assets/<sha256>.<ext>` and `fonts/` subdirectories, and
  optional `comments.json`.

## Store Snapshot Root

```ts
type PunchFile = {
  punchFileFormatVersion: 1;
  schema: { schemaVersion: 2; sequences: Record<string, number> };
  records: PunchRecord[]; // the `main` lane
  lanes?: Record<string, PunchRecord[]>; // side lanes, e.g. `comments`
};
```

Serialization orders `records` as document, page, assets, nodes in paint
order, then the rest by type and id. `lanes` is omitted when no side lane
holds records. Record ids are unique across `records` and every lane.

## Records

Every record is `{ id, typeName, ...fields }` with a `meta` object for
host data.

| `typeName`       | Id                                   | Lane       | Fields                                                                                                                                                                                         |
| ---------------- | ------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `document`       | `document:document` (singleton)      | `main`     | `name`                                                                                                                                                                                         |
| `page`           | `page:<id>`; v1 has one, `page:page` | `main`     | `name`, `index`                                                                                                                                                                                |
| `node`           | bare node id (no prefix)             | `main`     | node fields below, `parentId`, `index`                                                                                                                                                         |
| `asset`          | `asset:<id>`                         | `main`     | `type: "image"`, `props: { name, src, w, h, mimeType, fileSize? }`                                                                                                                             |
| `comment-thread` | `comment-thread:<id>`                | `comments` | `pageId`, `anchor`, `createdBy`, `createdAt`, `number` (stable pin number, never reused), `resolved: { at, by } \| null`, `work: { status: "fixing" \| "fixed", at, by } \| null`, `isDeleted` |
| `comment`        | `comment:<id>`                       | `comments` | `threadId`, `pageId`, `authorId`, `createdAt`, `editedAt`, `body` (plain text), `isDeleted`                                                                                                    |

- **Order.** `index` is a fractional index key (base62 string). Siblings that
  share a `parentId` sort ascending by `index`, ties by id. Paint order is a
  depth-first walk from `root`.
- **Top level.** Top-level nodes use `parentId: "root"`, not the page id.
- **Assets.** `src` is whatever the asset store produced: a data URL
  in memory or standalone SVG, a relative `assets/<sha256>.<ext>` path in a
  folder workspace, or a host URL.
  `mimeType` is `image/png` or `image/jpeg`. Saved documents carry only assets
  referenced by an image node or layer mask.
- **Comment anchors.** `{ type: "shape", shapeId, x, y, isPrecise }`
  (x/y normalized 0–1), `{ type: "point", x, y }`,
  `{ type: "region", x, y, w, h, pinX?, pinY? }`, or `{ type: "page" }`.

## Lanes

A record type's lane decides where it lives in the file and whether it joins
the drawing:

| Lane       | Types                       | File             | Snapshot and undo |
| ---------- | --------------------------- | ---------------- | ----------------- |
| `main`     | document, page, node, asset | `records`        | yes               |
| `comments` | comment-thread, comment     | `lanes.comments` | no                |

## Node Families

| Type       | Saved responsibility                                                                                                                                                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `artboard` | Rectangular production surface: name, size, background, lock, transform, optional saved selections (`selectionChannels`).                                                                                                                               |
| `empty`    | Named layer placeholder with no rendered content yet.                                                                                                                                                                                                   |
| `group`    | Named container with transform.                                                                                                                                                                                                                         |
| `text`     | Editable text, local font descriptor, size, tracking, optional per-character `characterStyles` (`kerning` and `baselineShift` in 1/1000 em, `alternate` as an OpenType feature tag and glyph index separated by a hyphen), appearance, warp, transform. |
| `shape`    | Live polygon, ellipse, or star with size, points, optional corner radius (`cornerRadius`, or `cornerRadii` per corner), appearance, transform.                                                                                                          |
| `image`    | Raster artwork that references an `asset` record by `assetId`, plus optional saved selections (`selectionChannels`).                                                                                                                                    |
| `vector`   | Vector object with optional child paths and path composition. `compoundWrapper` marks a vector made only to hold a compound path.                                                                                                                       |
| `path`     | Editable contours, fill rule, appearance, transform.                                                                                                                                                                                                    |

Text, shape, and path nodes store an `appearance` stack:

```ts
type Appearance = {
  fills: FillLayer[]; // bottom → top, at most 8
  strokes: StrokeLayer[]; // bottom → top, at most 8; paint over fills
};
type FillLayer = {
  id: string; // unique within the node
  enabled: boolean;
  opacity: number; // 0..1
  paint:
    | { kind: "solid"; color: string } // canonical #rrggbb
    | {
        kind: "linear-gradient";
        start: { x: number; y: number }; // normalized to the paint box
        end: { x: number; y: number };
        stops: { id: string; offset: number; color: string; opacity: number }[]; // 2–8, sorted
      };
};
type StrokeLayer = FillLayer & {
  width: number; // >= 0, node-local units
  align: "center" | "inside" | "outside";
  cap: "butt" | "round" | "square";
  join: "miter" | "round" | "bevel";
  miterLimit: number; // >= 1
};
```

Text, shape, standalone path, vector, and group nodes may store `effects`
(absent means none). Paths inside a vector never do; the vector owns the
shadow. `extrude` is valid only on text, shape, and standalone path nodes.

```ts
type BaseEffect = {
  id: string; // unique within the node
  enabled: boolean;
  color: string; // canonical #rrggbb
  opacity: number; // 0..1
  x: number; // offset in the owner's local units (group space for groups)
  y: number;
};
type Effect =
  | (BaseEffect & {
      kind: "drop-shadow";
      blur: number; // >= 0, CSS box-shadow blur radius (stdDeviation = blur / 2)
    })
  | (BaseEffect & { kind: "extrude" }); // no blur
// effects: Effect[] — at most 4, painted in list order under the owner
```

Image, text, shape, standalone path, vector, and group nodes may store masks
and a clipping flag (absent means none and unclipped). Paths inside a vector
never do.

```ts
type LayerMask = {
  assetId: `asset:${string}` | null; // alpha-coded PNG; null = never painted
  bounds: { x: number; y: number; width: number; height: number }; // integer px
  outside: 0 | 255; // mask value outside `bounds`
  enabled: boolean;
  linked: boolean;
  placement: [a, b, c, d, e, f] | null; // parent space; null exactly when linked
  density: number; // 0..1
  feather: number; // 0..250 px, σ = feather / 2
};
type VectorMask = {
  contours: VectorContour[]; // filled area shows the layer
  fillRule: "evenodd" | "nonzero";
  invert: boolean;
  enabled: boolean;
  linked: boolean;
  placement: [a, b, c, d, e, f] | null;
  density: number;
  feather: number;
};
// mask?: LayerMask | null; vectorMask?: VectorMask | null; clipped?: boolean
```

A mask's value is its PNG's alpha; RGB is ignored. Mask space is the node's
local units (an image's sample plane, the coordinates its payload is placed
in); a group's mask lives in its parent's space. `clipped` clips the node to
the nearest unclipped sibling below it in the same parent.

The same node types may store `blendMode` (absent means `normal`): `normal`,
`darken`, `multiply`, `color-burn`, `lighten`, `screen`, `color-dodge`,
`overlay`, `soft-light`, `hard-light`, `difference`, `exclusion`, `hue`,
`saturation`, `color`, or `luminosity`.

Image nodes store logical Raster bounds and an optional finite standalone
writable plane:

```ts
type ImageNode = {
  type: "image";
  assetId: `asset:${string}`; // pixels live on the asset, never the node
  alphaLocked?: boolean; // keeps transparent pixels transparent
  width: number;
  height: number;
  baseX?: number;
  baseY?: number;
  baseWidth?: number;
  baseHeight?: number;
  pixelWidth?: number;
  pixelHeight?: number;
  writableX?: number;
  writableY?: number;
  writableWidth?: number;
  writableHeight?: number;
  transform: Transform;
};
```

`width` and `height` define the node's logical render, hit, selection, and
transform bounds. `baseX`, `baseY`, `baseWidth`, and `baseHeight` place the
single persisted payload behind those bounds when Crop retains source pixels
outside the visible rectangle. They are not tile coordinates or extra payloads.
`pixelWidth` and `pixelHeight` record the committed payload's intrinsic sample
plane. Ordinary Raster resize updates them with the resampled resident Canvas;
they remain independent from Crop-visible and Frame-writable bounds.
`writableX`, `writableY`, `writableWidth`, and
`writableHeight` store a standalone Raster's finite paintable rectangle when it
differs from the logical content bounds. They are omitted for imported images
whose own rectangle is writable. While an image remains Frame-owned, its
writable domain is derived from the Frame; detaching it snapshots that domain
into these fields.

## Common Fields

Every node record has:

```ts
{
  id: string;
  typeName: "node";
  type: NodeType;
  parentId: "root" | string;
  index: IndexKey;
  visible: boolean;
  opacity: number; // 0..1
  meta: Record<string, unknown>;
}
```

Transform:

```ts
{
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}
```

## Text Warps

Text warp kinds:

- `none`
- `arch` with `bend`
- `wave` with `amplitude` and `cycles`
- `slant` with `rise`
- `circle` with `radius`, `sweepDeg`, `pathPosition`, and `inverted`

## Vector Geometry

Vector contours store editable source geometry:

```ts
type VectorContour = {
  closed: boolean;
  segments: VectorSegment[];
};
```

Each segment stores `point`, `handleIn`, `handleOut`, and `pointType`
(`corner` or `smooth`).

Path fill rules are `evenodd` or `nonzero`. Vector path composition is
`independent`, `compound-fill`, `unite`, `subtract`, `intersect`, or `exclude`.
Source-backed vectors may store:

```ts
type VectorSvgSource = {
  type: "svg";
  source: string;
  width: number;
  height: number;
};
```

## Validation Rules

- Records are strict. Unknown fields are rejected.
- Numeric fields must be finite numbers.
- Ids are unique and non-empty, with no surrounding whitespace. Prefixed
  types carry their prefix.
- Nodes cannot parent themselves. Non-root parents must exist.
- Artboards must live at root.
- Vector nodes may contain only path children.
- Path nodes may live at root, under artboards, under groups, or under vectors.
- Every image node `assetId` and layer mask `assetId` resolves to an `asset`
  record.
- Every comment `threadId` resolves to a `comment-thread` record.
- Files store durable design data only, not selection, hover, viewport,
  compiled render surfaces, Paper sessions, or overlay state.

## Schema Versioning & Migrations

Serialized store snapshots carry `punchFileFormatVersion` (`1`) and `schema`
(`schemaVersion: 2`). Migrations run in `@punchpress/store`; sequences live in
`packages/punch-schema/src/create-punch-schema.ts`.

| Sequence                           | Scope  | Migrates                    |
| ---------------------------------- | ------ | --------------------------- |
| `com.punchpress.store`             | store  | entire record map           |
| `com.punchpress.document`          | record | `document` records          |
| `com.punchpress.page`              | record | `page` records              |
| `com.punchpress.node`              | record | `node` records              |
| `com.punchpress.asset`             | record | `asset` records             |
| `com.punchpress.comment-thread`    | record | `comment-thread` records    |
| `com.punchpress.comment`           | record | `comment` records           |
| `com.punchpress.instance-presence` | record | `instance-presence` records |

- Append new migrations as `<sequenceId>/<n>`; never edit shipped ones; up-only (no `down`).
- On load, pending migrations run ordered by `dependsOn`; missing sequences run retroactively by default.
- Snapshots with `punchFileFormatVersion !== 1` fail with `"Unsupported snapshot format version: <n>"`. Snapshots with `schemaVersion !== 2`, unknown sequences, or newer sequence versions fail with `"This snapshot was saved by a newer version of Punch Press."`.
- Every record passes strict validation and cross-record checks after migration; runtime renderers never invent saved values.

## Clipboard Payloads

Paste precedence chooses the highest-fidelity supported payload:

1. **PunchPress-owned editable payload** (beats generic representations; preserves editable source data, styling, relative layout, layer order, and parent-child relationships; generates new node ids every paste; offsets repeated same-document paste).
2. **Supported external image/file payload** (PNG and JPEG file items become image nodes through the canvas image import path).
3. **Plain text** (becomes a text node).
4. **Unsupported payload** (no-op).
