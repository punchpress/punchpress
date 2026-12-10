---
summary: Defines the packaged `.punch` document constants, version, root shape, node families, transforms, warps, vector contours, and validation constraints.
read_when:
  - changing `packages/punch-schema/src/schema.ts`, document load/save, or persisted node fields
  - debugging a `.punch` file that fails validation or loses editable source data
  - deciding whether a field belongs in saved document state or transient editor state
---

# Punch Format

`.punch` files are packaged design documents. The package layout is defined in
[Punch package](punch-package.md).

| Constant | Value |
| --- | --- |
| Extension | `.punch` |
| MIME type | `application/vnd.punchpress.document` |
| Current version | `1.13` |
| Root parent id | `root` |
| Default basename | `untitled-design` |

## Root

```ts
type DesignDocument = {
  version: "1.13";
  assets: Record<string, DocumentAsset>;
  nodes: Node[];
};
```

`document.json` stores package-safe design data. Runtime editor snapshots may
hydrate image nodes with transient `src` data URLs; saved package documents do
not store image bytes inline.

`nodes` is ordered tree order. Relationships use string ids and `parentId`.

## Node Families

| Type | Saved responsibility |
| --- | --- |
| `artboard` | Rectangular production surface: name, size, background, lock, transform, optional saved selections (`selectionChannels`). |
| `empty` | Named layer placeholder with no rendered content yet. |
| `group` | Named container with transform. |
| `text` | Editable text, local font descriptor, size, tracking, optional per-character `characterStyles` (`kerning`, `baselineShift`, both in 1/1000 em), appearance, warp, transform. |
| `shape` | Live polygon, ellipse, or star with size, points, optional corner radius, appearance, transform. |
| `image` | Raster artwork that references a document raster asset, plus optional saved selections (`selectionChannels`). |
| `vector` | Vector object with optional child paths and path composition. |
| `path` | Editable contours, fill rule, appearance, transform. |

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
shadow.

```ts
type Effect = {
  id: string; // unique within the node
  kind: "drop-shadow";
  enabled: boolean;
  color: string; // canonical #rrggbb
  opacity: number; // 0..1
  x: number; // offset in the owner's local units (group space for groups)
  y: number;
  blur: number; // >= 0, CSS box-shadow blur radius (stdDeviation = blur / 2)
};
// effects: Effect[] — at most 4, painted in list order under the owner
```

Image nodes store logical Raster bounds and an optional finite standalone
writable plane:

```ts
type ImageNode = {
  type: "image";
  assetId: string;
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

Every node has:

```ts
{
  id: string;
  parentId: "root" | string;
  visible: boolean;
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

- Documents are strict. Unknown fields are rejected.
- Numeric fields must be finite numbers.
- Node ids must be unique.
- Nodes cannot parent themselves.
- Non-root parents must exist.
- Artboards must live at root.
- Vector nodes may contain only path children.
- Path nodes may live at root, under artboards, under groups, or under vectors.
- Saved documents store durable design data only, not selection, hover, viewport,
  compiled render surfaces, Paper sessions, or overlay state.
- Every image node `assetId` resolves to a raster asset.
- Package `document.json` does not store image `src` fields.
