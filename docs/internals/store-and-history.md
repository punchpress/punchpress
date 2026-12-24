---
summary: Explains the record store as document source of truth, the paint-ordered nodes projection, the session store, per-diff undo with marks and raster effects, record lanes, store listeners and side effects, and dirty state.
read_when:
  - changing record writes, the nodes projection, session store slices, undo/redo, gestures, or dirty state
  - adding a record type, a lane, a store side effect, or a listener that reacts to document changes
  - deciding whether a value is a saved record, session state, or transient gesture state
---

# Store And History

The document is a typed record store (`@punchpress/store`, a port of
tldraw's `@tldraw/store`). Record types and file shape are in
[Punch format](../reference/punch-format.md).

## Ownership

| State                 | Lives in                          | Examples                                                                                         |
| --------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------ |
| Document records      | `editor.store`                    | document, page, nodes, assets, comments.                                                         |
| Session state         | `editor.sessionStore` (Zustand)   | `nodes` projection, active tool, selection, active layer, viewport, font catalog, editing modes. |
| Transient interaction | session store or preview channels | hover, drag preview, rotation session, path positioning, panning.                                |
| Clipboard state       | session store                     | copied payload and paste sequencing.                                                             |

Do not store hover, viewport, cursor, Paper sessions, or render caches in
records.

## Records And Projection

- `editor.store` is the single document truth. Records are an immutable map
  replaced once per outermost `atomic`, so identity means unchanged.
- `editor.nodes.all` (session `nodes`) is a projection: node records in paint
  order with `typeName`, `index`, and `meta` stripped. Image nodes gain `src`
  and `mimeType` from their asset, resolved through the asset store. Unchanged
  records keep their projected objects.
- Session writes that carry `nodes` commit through `writeNodes`: changed nodes
  are put, missing nodes removed, array order becomes per-parent `index`
  (the longest already-ascending run keeps its keys), and new image pixels go
  onto asset records (copy-on-write when another node shares the asset). The
  result is one atomic diff.
- Store changes the session did not make (undo, remote merges, snapshots,
  direct record writes) re-project into `nodes`; selection, editing, and
  hover drop ids that no longer exist.
- Local writes check the node envelope; full per-type validation runs on
  snapshot loads, files, and remote merges.

## Assets

`new Editor({ assets })` takes a host `PunchAssetStore`
(`upload`, optional `resolve` and `remove`, tldraw `TLAssetStore`). Without
one, asset `src` stays a data URL. With one, new data-URL pixels upload in the
background and the asset's `src` becomes the returned URL outside history,
unless the asset changed meanwhile. `resolve` may be async; the image shows
nothing until it settles. `remove` is not called yet.

## History

`HistoryManager` (`engine/src/history/history-manager.ts`) mirrors tldraw's: a
store history interceptor squashes user diffs into pending changes, `stop`
entries bound undo steps, and undo/redo replay reversed diffs.

- `editor.run(fn, { history })` runs `fn` in one store transaction and, outside
  a gesture, one undo step. Modes: `record`, `record-preserveRedoStack`,
  `ignore`. An outer `ignore` wins.
- Only writes inside `run` or an open mark are recorded. Remote changes and
  undo/redo replays are never recorded.
- Rebase both sides of older history entries when a peer changes a field,
  even if the new value matches an earlier local one. Replay any pending
  local edits on top of that accepted value. Undo and Redo transfer only
  the changes they actually applied to the opposite stack.
- Gestures use `editor.history.mark` → `editor.history.commit(mark, effect?)`,
  or `editor.history.cancelGesture`/`editor.history.revertToMark` (tldraw
  `bailToMark`, not redoable). A mark that recorded nothing leaves no step.
  `editor.history.hasOpenStep` is true while a mark is open; deferred
  whole-document work such as scratchpad autosave waits for it.
- Raster pixels live outside records. A stroke or resize commits an
  `effect` entry `{ undo, redo }` with its mark; replay interleaves effects and
  diffs in order.
- History keeps 100 steps. Loads, new documents, and `loadSnapshot` clear it.

## Lanes

Each record type has a lane. Only the `main` lane is undoable and part of
`getSnapshot`/`loadSnapshot`. The `comments` lane saves with the file and
opening a file replaces it, but comment writes never enter undo and a drawing
snapshot load leaves comments in place.

## Listeners And Side Effects

- `store.listen(fn, { source, scope })` receives `{ changes, source }` once per
  transaction. `source` is `user` or `remote`; `scope` is `document`,
  `session`, or `presence` (`instance-presence` records are `presence`, all
  other types are `document`).
- `store.mergeRemoteChanges(fn)` tags writes `remote` and validates them
  fully. It cannot run inside another transaction.
- `store.sideEffects` registers before/after create, change, and delete
  handlers per type, plus operation-complete handlers. Before handlers may
  rewrite a record or veto a delete. After handlers run inside the same
  transaction, so their writes join the triggering change and its undo step.
  Operation-complete runs after listeners. Snapshot loads skip side effects.

## Dirty State

`editor.document.markSaved(checkpoint)` stores the record map, applied raster
effects and cover frame. The document is dirty when the cover or effects differ
or the document records differ by value; comparisons cache by record-map reference. `subscribeDirtyState`
notifies after store changes and history or save transitions, once `isDirty`
holds its final value.

Active layer is session state. Store changes reconcile it after insert, load,
undo, redo, and deletion so a non-empty document always has exactly one.
