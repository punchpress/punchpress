---
summary: Defines the `.punch` ZIP entries (mimetype, document.json, side-lane JSON such as comments.json, raster asset files), how asset `src` maps to package paths, and package integrity rules.
read_when:
  - changing `.punch` packaging, raster asset persistence, side-lane entries, save, or reopen
  - debugging a saved file that loses raster pixels, comments, or cannot resolve an asset entry
---

# Punch Package

`.punch` is a ZIP package. `packages/punch-schema/src/package.ts` writes and
reads it.

```text
design.punch
  mimetype
  document.json
  comments.json
  assets/
    raster/
      <asset-id>.png
      <asset-id>.jpg
    channels/
      <nodeId>/<channelId>.png
```

| Entry | Contents |
| --- | --- |
| `mimetype` | `application/vnd.punchpress.document` |
| `document.json` | The [Punch file](punch-format.md) without `lanes`: `punchFileFormatVersion`, `schema`, `records`. |
| `<lane>.json` | `{ "records": [...] }` for each non-empty side lane. `comments.json` holds comment threads and comments. |
| `assets/raster/<id>.<ext>` | Pixel bytes for one asset record. `<id>` is the asset id without `asset:`, percent-encoded; `<ext>` is `jpg` for JPEG, else `png`. |

## Asset Sources

- **Write.** Each asset whose `src` is a data URL moves its bytes to
  `assets/raster/...`; the record's `src` becomes that path and `fileSize` the
  byte length. Host URLs pass through unchanged.
- **Read.** Each asset whose `src` starts with `assets/` gets its entry's bytes
  back as a data URL, so files open standalone with the built-in asset store.
- Pixel edits write PNG so alpha stays representable. Imported JPEGs stay JPEG
  until edited. Async serialization snapshots resident Raster surfaces first,
  so the package carries the latest committed pixels.

## Reading

Root-level `*.json` entries other than `document.json` fold back into the
file's `lanes` by file name before parsing. `document.json` may also be a
legacy `{ version, nodes, assets }` document; legacy asset `ref` paths resolve
through the same `assets/` lookup. See
[Schema versioning](schema-migration.md#legacy-documents).

## Saved Selections

Artboard and image node records may carry `selectionChannels` (Select > Save
Selection). Each channel is a plane-sized grayscale PNG, white = selected.
Package write moves each PNG to `assets/channels/<nodeId>/<channelId>.png` and
stores that path in the channel's `src`; open turns it back into a data URL.
A missing channel file is a load error.

## Integrity

- A `mimetype` entry, when present, must match the Punch MIME type.
- `document.json` must exist.
- Every asset `src` under `assets/` must name an existing entry.
- Unknown files are ignored.

## Related

- [Punch format](punch-format.md)
- [Schema versioning](schema-migration.md)
- [Resident Canvas2D decision](../decisions/raster-resident-canvas-surface.md)
