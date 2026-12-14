import { afterEach, describe, expect, test } from "bun:test";
import {
  type AgentHost,
  createRoomAgentPeer,
  handleToolCall,
} from "@punchpress/agent";
import { createPresenceState, Editor } from "@punchpress/engine";
import type { AssetRecord, PunchRecord } from "@punchpress/punch-schema";
import {
  InMemorySocketPair,
  SocketRoom,
  SyncClient,
} from "@punchpress/sync-core";

const PNG_2x1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwyhDAA/2wX7+K0jZQAAAABJRU5ErkJggg==";
const claude = { id: "claude", name: "Claude" };
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

const createRoom = (validateChanges?: () => void) => {
  const seed = new Editor();
  const room = new SocketRoom<PunchRecord>({
    initialSnapshot: seed.store.getStoreSnapshot("document"),
    schema: seed.store.schema,
    validateChanges,
  });
  cleanups.push(() => room.close());
  return room;
};

const connectPerson = (room: SocketRoom<PunchRecord>, name: string) => {
  const editor = new Editor();
  const ready = Promise.withResolvers<void>();
  const pair = new InMemorySocketPair(room, name);
  const client = new SyncClient({
    onLoad: () => ready.resolve(),
    onSyncError: () => undefined,
    presence: createPresenceState(editor, { color: "#02B1CC", id: name, name }),
    socket: pair.clientSocket,
    store: editor.store,
  });
  pair.connect();
  cleanups.push(() => client.close());
  return { client, editor, ready: ready.promise };
};

const waitForStoreCondition = (
  store: { listen: (listener: () => void) => () => void },
  predicate: () => boolean
) => {
  if (predicate()) {
    return Promise.resolve();
  }

  const deferred = Promise.withResolvers<void>();
  const unsubscribe = store.listen(() => {
    if (predicate()) {
      unsubscribe();
      deferred.resolve();
    }
  });
  return deferred.promise;
};

const agentOf = (editor: Editor) =>
  editor.collaboration
    .getCollaborators()
    .find((presence) => presence.userId === claude.id);

describe("room agent peer", () => {
  test("an agent's MCP edit reaches every person through the room, off their undo stacks", async () => {
    const room = createRoom();
    const ada = connectPerson(room, "ada");
    const grace = connectPerson(room, "grace");
    const uploads: string[] = [];
    const peer = createRoomAgentPeer({
      agent: claude,
      assets: {
        upload: () => {
          uploads.push("upload");
          return Promise.resolve({
            src: `https://sync.test/uploads/${uploads.length}`,
          });
        },
      },
      room,
    });
    cleanups.push(() => peer.close());
    await peer.ready;
    await Promise.all([ada.ready, grace.ready]);

    ada.editor.nodes.addShape({ x: -2000, y: 0 }, "ellipse");
    const adaNode = ada.editor.selection.id as string;
    await ada.client.flush();
    await waitForStoreCondition(peer.session.editor.store, () =>
      peer.session.getPersonSelection().includes(adaNode)
    );

    const host: AgentHost = {
      exportFrame: () => Promise.reject(new Error("no renderer")),
      getSession: () => peer.session,
      renderFrame: () => Promise.reject(new Error("no renderer")),
    };
    const result = await handleToolCall(host, claude, {
      args: {
        ops: [
          {
            node: { id: "front", name: "Front", type: "frame", x: 0, y: 0 },
            op: "create",
          },
          {
            node: {
              id: "title",
              parentId: "front",
              text: "HELLO",
              type: "text",
              x: 400,
              y: 400,
            },
            op: "create",
          },
          {
            node: {
              height: 300,
              id: "dot",
              parentId: "front",
              shape: "ellipse",
              type: "shape",
              width: 300,
              x: 500,
              y: 900,
            },
            op: "create",
          },
          {
            id: "art",
            op: "place_image",
            parentId: "front",
            source: { dataUrl: PNG_2x1 },
            width: 400,
            x: 0,
            y: 0,
          },
        ],
      },
      name: "edit",
    });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0].text).created).toEqual([
      "front",
      "title",
      "dot",
      "art",
    ]);
    // The tool result means the room has the nodes, not just the peer.
    for (const id of ["front", "title", "dot", "art"]) {
      expect(room.getRecord(id)?.typeName).toBe("node");
    }

    await Promise.all(
      [ada, grace].map(({ editor }) =>
        waitForStoreCondition(
          editor.store,
          () => !!editor.nodes.get("art") && Boolean(agentOf(editor)?.cursor)
        )
      )
    );

    for (const { editor } of [ada, grace]) {
      expect(editor.nodes.get("title").text).toBe("HELLO");
      expect(editor.nodes.get("dot").parentId).toBe("front");
      // Pixels uploaded before the commit: no peer ever sees a data URL.
      const asset = editor.store.get<AssetRecord>(
        editor.nodes.get("art").assetId
      );
      expect(asset.props.src).toBe("https://sync.test/uploads/1");

      const agent = agentOf(editor);
      expect(agent.kind).toBe("agent");
      expect(agent.userName).toBe("Claude");
      expect(agent.workingNodeIds).toEqual(["front"]);
      const bounds = editor.nodes.getWorldBounds(agent.selectedNodeIds[0]);
      expect(agent.cursor).toEqual({
        x: (bounds.minX + bounds.maxX) / 2,
        y: (bounds.minY + bounds.maxY) / 2,
      });
    }
    expect(uploads).toEqual(["upload"]);

    // Ada's undo reverts her own shape, never the agent's frame.
    ada.editor.history.undo();
    expect(ada.editor.nodes.get(adaNode)).toBeFalsy();
    expect(ada.editor.nodes.get("front")).toBeTruthy();
    grace.editor.history.undo();
    expect(grace.editor.nodes.get("front")).toBeTruthy();
    expect(grace.editor.history.canUndo).toBe(false);
  });

  test("closing the peer drops the agent's presence from every person", async () => {
    const room = createRoom();
    const ada = connectPerson(room, "ada");
    const peer = createRoomAgentPeer({ agent: claude, room });
    await peer.ready;
    peer.session.setPresence({
      cursor: { x: 10, y: 20 },
      selectedNodeIds: [],
      workingNodeIds: [],
    });
    await waitForStoreCondition(
      ada.editor.store,
      () => agentOf(ada.editor)?.cursor?.x === 10
    );

    peer.close();
    await waitForStoreCondition(ada.editor.store, () => !agentOf(ada.editor));
    expect(ada.editor.collaboration.getCollaborators()).toEqual([]);
  });

  test("an edit the room discards reports an error even with nothing created", async () => {
    let refuse = false;
    const room = createRoom(() => {
      if (refuse) {
        throw new Error("room refuses");
      }
    });
    const peer = createRoomAgentPeer({ agent: claude, room });
    cleanups.push(() => peer.close());
    await peer.ready;
    const host: AgentHost = {
      exportFrame: () => Promise.reject(new Error("no renderer")),
      getSession: () => peer.session,
      renderFrame: () => Promise.reject(new Error("no renderer")),
    };
    const edit = (ops: unknown[]) =>
      handleToolCall(host, claude, { args: { ops }, name: "edit" });

    const created = await edit([
      {
        node: {
          height: 10,
          id: "dot",
          shape: "ellipse",
          type: "shape",
          width: 10,
          x: 0,
          y: 0,
        },
        op: "create",
      },
    ]);
    expect(created.isError).toBeUndefined();

    refuse = true;
    const moved = await edit([{ id: "dot", op: "update", x: 50 }]);
    const deleted = await edit([{ ids: ["dot"], op: "delete" }]);

    expect(moved.isError).toBe(true);
    expect(deleted.isError).toBe(true);
    expect(room.getRecord("dot")?.typeName).toBe("node");
  });
});
