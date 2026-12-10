---
summary: Defines Punch file versioning: the file format version, store schema sequences and per-record-type migrations, newer-file rejection, and conversion of legacy 1.8–1.12 documents into records.
read_when:
  - adding a record migration, a new record type, or changing a persisted field
  - deciding how an older or newer `.punch` file should load
  - debugging a file that fails with "saved by a newer version" or loses data on upgrade
---

# Schema Versioning

Punch files carry two versions: `punchFileFormatVersion` (the root shape, `1`)
and `schema` (tldraw-style store schema, `schemaVersion: 2`). Migrations run
in `@punchpress/store`; Punch Press sequences live in
`packages/punch-schema/src/create-punch-schema.ts`.

## Sequences

`schema.sequences` maps each sequence id to the number of migrations applied
when the file was saved.

| Sequence | Scope | Migrates |
| --- | --- | --- |
| `com.punchpress.store` | store | the whole record map |
| `com.punchpress.document` | record | `document` records |
| `com.punchpress.page` | record | `page` records |
| `com.punchpress.node` | record | `node` records |
| `com.punchpress.asset` | record | `asset` records |
| `com.punchpress.comment-thread` | store | `comment-thread` records |
| `com.punchpress.comment` | record | `comment` records |

A migration id is `<sequenceId>/<n>`.

| Migration | Change |
| --- | --- |
| `com.punchpress.comment-thread/1` | Numbers threads in `createdAt` order (deleted threads included) and sets `work: null`. Store scope, since numbering reads every thread. |
| `com.punchpress.node/1` | Optional `mask`, `vectorMask`, `clipped`, and `selectionChannels`. No data change; older apps refuse the file as newer. |

## Rules

- Add a migration by appending to its sequence; never edit a shipped one.
- Migrations are up-only (no `down`).
- On load, every migration after the file's recorded version runs, ordered
  by `dependsOn`. A sequence missing from the file runs in full when
  `retroactive` (the default).
- A file is rejected with "This file was saved by a newer version of Punch
  Press." when its `schemaVersion` is not `2`, it names an unknown sequence, or
  a sequence version exceeds the app's.
- Any other `punchFileFormatVersion` than `1` is rejected as unsupported.
- After migration every record passes its full validator and the
  cross-record checks in [Punch format](punch-format.md#validation-rules).
  Normalization never hides invalid structure.
- Runtime renderers do not invent saved values.

## Legacy Documents

A JSON root without `punchFileFormatVersion` is a legacy
`{ version, nodes, assets }` document (`packages/punch-schema/src/legacy-document.ts`):

1. `1.8` folds flat `fill`, `stroke`, `strokeWidth`, and path stroke style into
   a one-layer appearance stack (text and shape strokes take round cap/join and
   miter 4; miter limits below 1 become 4; `none`/`transparent` mean no layer;
   color alpha becomes layer opacity). `1.9`–`1.11` pass through unchanged to
   `1.12`. `1.7` and older are unsupported.
2. The `1.12` document validates against the legacy schema.
3. Conversion adds `document:document` and `page:page`, gives each node an
   `index` from its array position among siblings, prefixes asset ids with
   `asset:`, and moves image `src`/`mimeType` (or the legacy asset `ref`) onto
   one `asset` record per asset id.

Saving always writes v1. Clipboard payloads stay node arrays tagged with
`documentVersion: "1.12"` and use the same 1.8 upgrade.
