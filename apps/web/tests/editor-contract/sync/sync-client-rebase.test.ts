import { afterEach, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import {
  type ClientSentEvent,
  type PersistentClientSocket,
  RecordOpType,
  type ServerSentEvent,
  type SocketStatusListener,
  SYNC_PROTOCOL_VERSION,
  SyncClient,
  ValueOpType,
} from "@punchpress/sync-core";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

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

const createScriptedSocket = () => {
  const sent: ClientSentEvent<any>[] = [];
  const messageListeners = new Set<(msg: ServerSentEvent<any>) => void>();
  const statusListeners = new Set<SocketStatusListener>();
  const connectWaiters = new Set<() => void>();
  let status: "online" | "offline" = "online";
  const setStatus = (next: "online" | "offline") => {
    status = next;
    for (const cb of [...statusListeners]) {
      cb({ status: next });
    }
  };
  const socket: PersistentClientSocket<
    ClientSentEvent<any>,
    ServerSentEvent<any>
  > = {
    close: () => undefined,
    get connectionStatus() {
      return status;
    },
    onReceiveMessage: (cb) => {
      messageListeners.add(cb);
      return () => messageListeners.delete(cb);
    },
    onStatusChange: (cb) => {
      statusListeners.add(cb);
      return () => statusListeners.delete(cb);
    },
    restart: () => {
      setStatus("offline");
      setStatus("online");
    },
    sendMessage: (msg) => {
      sent.push(msg);
      if (msg.type === "connect") {
        for (const notify of [...connectWaiters]) {
          notify();
        }
      }
    },
  };
  const receive = (msg: ServerSentEvent<any>) => {
    for (const cb of messageListeners) {
      cb(msg);
    }
  };
  const connects = () =>
    sent.filter((msg) => msg.type === "connect") as Extract<
      ClientSentEvent<any>,
      { type: "connect" }
    >[];
  const waitForConnectCount = (count: number) => {
    if (connects().length >= count) {
      return Promise.resolve();
    }

    const deferred = Promise.withResolvers<void>();
    const onConnect = () => {
      if (connects().length >= count) {
        connectWaiters.delete(onConnect);
        deferred.resolve();
      }
    };
    connectWaiters.add(onConnect);
    return deferred.promise;
  };

  return { connects, receive, socket, waitForConnectCount };
};

test("a rebase whose own changes no longer apply rolls back and rehydrates from scratch", async () => {
  const editor = new Editor();
  const { connects, receive, socket, waitForConnectCount } =
    createScriptedSocket();
  const client = new SyncClient({
    fps: 1000,
    onLoad: () => undefined,
    onSyncError: () => undefined,
    socket,
    store: editor.store,
  });
  cleanups.push(() => client.close());

  receive({
    connectRequestId: client.latestConnectRequestId as string,
    diff: {},
    hydrationType: "wipe_presence",
    protocolVersion: SYNC_PROTOCOL_VERSION,
    schema: editor.store.schema.serialize(),
    serverClock: 0,
    type: "connect",
  });

  editor.nodes.addShape({ x: 100, y: 100 }, "ellipse");
  const localId = editor.selection.id as string;
  const remoteRecord = { ...editor.store.get(localId), id: "remote-shape" };
  client.flush().catch(() => undefined);

  let refuseLocal = false;
  editor.store.sideEffects.registerBeforeCreateHandler("node", (record) => {
    if (refuseLocal && record.id === localId) {
      throw new Error("own change no longer applies");
    }
    return record;
  });
  refuseLocal = true;

  const nextConnect = waitForConnectCount(connects().length + 1);
  receive({
    diff: { "remote-shape": [RecordOpType.Put, remoteRecord] } as any,
    serverClock: 1,
    type: "patch",
  });
  await nextConnect;

  expect(editor.store.get("remote-shape" as any)).toBe(undefined);
  expect(connects().at(-1)?.lastServerClock).toBe(-1);
});

test("presence buffered during a gesture applies every op in order", async () => {
  const editor = new Editor();
  const { receive, socket } = createScriptedSocket();
  let busy = false;
  const client = new SyncClient({
    fps: 1000,
    isBusy: () => busy,
    onLoad: () => undefined,
    onSyncError: () => undefined,
    socket,
    store: editor.store,
  });
  cleanups.push(() => client.close());

  receive({
    connectRequestId: client.latestConnectRequestId as string,
    diff: {},
    hydrationType: "wipe_presence",
    protocolVersion: SYNC_PROTOCOL_VERSION,
    schema: editor.store.schema.serialize(),
    serverClock: 0,
    type: "connect",
  });
  busy = true;

  const id = "instance-presence:peer";
  receive({
    diff: {
      [id]: [
        RecordOpType.Put,
        {
          color: "#ff0000",
          cursor: null,
          id,
          kind: "person",
          lastActivityTimestamp: null,
          meta: {},
          selectedNodeIds: [],
          typeName: "instance-presence",
          userId: "peer",
          userName: "Peer",
          workingNodeIds: [],
        },
      ],
    } as any,
    serverClock: 1,
    type: "patch",
  });
  receive({
    diff: {
      [id]: [RecordOpType.Patch, { cursor: [ValueOpType.Put, { x: 4, y: 5 }] }],
    } as any,
    serverClock: 2,
    type: "patch",
  });
  await waitForStoreCondition(
    editor.store,
    () =>
      (
        editor.store.get(id as any) as
          | { cursor?: { x: number; y: number } }
          | undefined
      )?.cursor?.x === 4
  );

  expect(editor.store.get(id as any)).toMatchObject({
    cursor: { x: 4, y: 5 },
    userName: "Peer",
  });
});
