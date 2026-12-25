---
summary: Live sync layout and data flow: sync-core rooms and clients, useSync in the web app, room agent peers, and the dev sync server.
read_when:
  - changing packages/sync-core, use-sync, room mode, createRoomAgentPeer, or apps/sync-server
  - deciding whether an agent host should write the live editor directly or join a room
---

# Live sync

A port of tldraw `@tldraw/sync-core` + `@tldraw/sync`.

## Layout

- `packages/sync-core`: `SocketRoom` (server authority, one per document),
  `SyncClient` (push, speculative changes, rebase), `ClientWebSocketAdapter`,
  `InMemorySocketPair` (a client wired straight to a room, no network).
- `apps/web/src/editor-react/use-sync.ts`: tldraw `useSync` over an existing
  editor. Pushes `createPresenceState(editor, user)` and holds remote patches
  while `editor.history.hasOpenStep && !editor.tools.textEditing.nodeId` (a text edit
  keeps a step open for its whole session, so it does not hold). Turns raster
  checkpoints on while connected.
- `apps/web/src/platform/sync/`: room links (`?room=&sync=&name=`), the
  upload asset store, and `RoomSync`, the loading/reload overlay. The
  workspace builds the first tab's editor with that asset store.
- `packages/agent/src/room/room-agent-peer.ts`: `createRoomAgentPeer` gives
  an agent a headless editor synced to the room over `InMemorySocketPair`.
  Its `AgentSession` commits with `editor.run(write, { history: "ignore" })`
  (pushed like any user change), `settle()` awaits `client.flush()`, and
  `getPersonSelection()` reads the most recently active person's presence.
- `apps/sync-server`: Bun host after tldraw `simple-server-example`.
  `/connect/:roomId` WebSocket, `PUT|GET /uploads/:id`, `/mcp?room=<id>`
  (one room agent peer per MCP session). Rooms persist to
  `<data>/<roomId>.json`, written atomically about once a second.

## Data flow

Person edit: `editor.run` → store (source user) → `SyncClient` push → room
validates (record validators, then parent chain) → `push_result` to the
sender, patch to everyone else → each client rebases inside
`mergeRemoteChanges`. Accepted updates and reconnects also tell
`editor.history.rebaseChange` which fields a peer changed and whether a
local push is still pending. A local desktop agent supplies the same update
directly. Neither path adds an Undo step for the remote edit.

Agent edit: `handleToolCall` → `applyAgentEdit` uploads new image pixels
through the peer's asset store, commits on the peer editor, awaits
`settle()`, then walks presence. A push the room discarded rolls back, and
the tool reports the edit as rejected.

## Agent hosts

`AgentHost.getSession` picks the path. Electron without a room keeps
`createLocalAgentSession`, which writes the live editor directly with
`mergeRemoteChanges` and waits for the person's gesture first. Any host with
a room (Factory, the dev server) uses a room agent peer instead: the room
orders the agent's pushes against people's edits, so the direct path and its
idle wait are not needed there.

In the desktop app, `desktop-agent-documents.ts` maps each MCP session to the
tab it opened with `open_document`. `getSession` returns that tab's editor, or
the active one for a session that opened nothing. `handleToolCall` resolves the
session once per call, so switching tabs never moves a running call. Hosts
without `AgentHost.documents` don't list the document tools.

## Run it by hand

```bash
bun run sync-server -- --port 5858 --data .sync-data
bun run dev
# open http://localhost:5173/?room=demo&sync=http://127.0.0.1:5858&name=Ada
# MCP: http://127.0.0.1:5858/mcp?room=demo
```
