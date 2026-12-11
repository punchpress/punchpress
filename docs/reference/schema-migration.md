---
summary: Defines PunchPress store schema versioning: the snapshot format version, store schema sequences, per-record-type migrations, and newer-schema rejection.
read_when:
  - adding a record migration, a new record type, or changing a persisted store field
  - deciding how an older or newer store snapshot or sync client schema should be handled
  - debugging a snapshot or sync session that fails with "saved by a newer version"
---

# Schema Versioning

Serialized store snapshots carry two versions: `punchFileFormatVersion` (the
snapshot envelope shape, `1`) and `schema` (tldraw-style store schema,
`schemaVersion: 2`). Migrations run in `@punchpress/store`; PunchPress
sequences live in `packages/punch-schema/src/create-punch-schema.ts`.

## Sequences

`schema.sequences` maps each sequence id to the number of migrations applied
when the snapshot was created. All baseline canonical sequences start at `0`.

| Sequence | Scope | Migrates |
| --- | --- | --- |
| `com.punchpress.store` | store | the whole record map |
| `com.punchpress.document` | record | `document` records |
| `com.punchpress.page` | record | `page` records |
| `com.punchpress.node` | record | `node` records |
| `com.punchpress.asset` | record | `asset` records |
| `com.punchpress.comment-thread` | record | `comment-thread` records |
| `com.punchpress.comment` | record | `comment` records |
| `com.punchpress.instance-presence` | record | `instance-presence` records |

A migration id is `<sequenceId>/<n>`.

## Rules

- Add a migration by appending to its sequence; never edit a shipped one.
- Migrations are up-only (no `down`).
- On load, every migration after the snapshot's recorded version runs, ordered
  by `dependsOn`. A sequence missing from the snapshot runs in full when
  `retroactive` (the default).
- A snapshot is rejected with "This snapshot was saved by a newer version of
  Punch Press." when its `schemaVersion` is not `2`, it names an unknown
  sequence, or a sequence version exceeds the app's.
- Any `punchFileFormatVersion` other than `1` (including legacy pre-record
  documents) is rejected as unsupported.
- After migration every record passes its full validator and the cross-record
  checks in [Punch format](punch-format.md#validation-rules). Normalization
  never hides invalid structure.
- Runtime renderers do not invent saved values.
