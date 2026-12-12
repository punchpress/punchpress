import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  createPunchStore,
  DEFAULT_PAGE_ID,
  DOCUMENT_RECORD_ID,
  DocumentRecordType,
  PageRecordType,
  type PunchRecord,
  punchSchema,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import {
  type RoomSnapshot,
  SocketRoom,
  type ValidateChanges,
} from "@punchpress/sync-core";

const PERSIST_INTERVAL_MS = 1000;

export const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export interface Rooms {
  get(roomId: string): SocketRoom<PunchRecord>;
  find(roomId: string): SocketRoom<PunchRecord> | undefined;
  flushAll(): void;
}

export const createRooms = (dataDir: string): Rooms => {
  mkdirSync(dataDir, { recursive: true });
  const rooms = new Map<
    string,
    { room: SocketRoom<PunchRecord>; persist: Persister }
  >();

  const open = (roomId: string) => {
    const file = join(dataDir, `${roomId}.json`);
    // oxlint-disable-next-line prefer-const -- forward-declared for closure captured before initialization
    let persist: Persister;
    const room = new SocketRoom<PunchRecord>({
      initialSnapshot: existsSync(file)
        ? (JSON.parse(readFileSync(file, "utf8")) as RoomSnapshot)
        : createEmptyDocument(),
      onDataChange: () => persist.schedule(),
      onSessionRemoved: (_room, { numSessionsRemaining }) => {
        if (numSessionsRemaining === 0) {
          persist.flush();
          room.close();
          rooms.delete(roomId);
        }
      },
      schema: punchSchema,
      validateChanges: validateNodeTree,
    });
    persist = createPersister(room, (snapshot) =>
      writeAtomically(file, JSON.stringify(snapshot))
    );
    rooms.set(roomId, { persist, room });
    return room;
  };

  return {
    flushAll: () => {
      for (const { persist } of rooms.values()) {
        persist.flush();
      }
    },
    find: (roomId) => rooms.get(roomId)?.room,
    get: (roomId) => {
      if (!SAFE_ID.test(roomId)) {
        throw new Error(`Invalid room id ${roomId}`);
      }
      const existing = rooms.get(roomId);
      return existing && !existing.room.isClosed()
        ? existing.room
        : open(roomId);
    },
  };
};

const validateNodeTree: ValidateChanges<PunchRecord> = (
  get,
  changedIds,
  values
) => {
  const deletedIds = new Set(changedIds.filter((id) => !get(id)));

  if (deletedIds.size > 0) {
    for (const record of values()) {
      if (record.typeName === "node" && deletedIds.has(record.parentId)) {
        throw new Error(`${record.id}: parent ${record.parentId} was deleted`);
      }
    }
  }

  for (const id of changedIds) {
    let record = get(id);

    if (record?.typeName !== "node") {
      continue;
    }

    const seen = new Set([id]);

    while (record.parentId !== ROOT_PARENT_ID) {
      const parent = get(record.parentId);

      if (parent?.typeName !== "node") {
        throw new Error(
          `${record.id}: parent ${record.parentId} does not exist`
        );
      }

      if (seen.has(parent.id)) {
        throw new Error(`${id}: parent cycle through ${parent.id}`);
      }

      seen.add(parent.id);
      record = parent;
    }
  }
};

const createEmptyDocument = () => {
  const store = createPunchStore();
  store.put([
    DocumentRecordType.create({ id: DOCUMENT_RECORD_ID }),
    PageRecordType.create({ id: DEFAULT_PAGE_ID }),
  ]);
  return store.getStoreSnapshot("document");
};

interface Persister {
  schedule(): void;
  flush(): void;
}

const createPersister = (
  room: SocketRoom<PunchRecord>,
  write: (snapshot: RoomSnapshot) => void
): Persister => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let writtenClock = room.getCurrentDocumentClock();
  const writeNow = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }

    const clock = room.getCurrentDocumentClock();

    if (clock !== writtenClock) {
      write(room.getCurrentSnapshot());
      writtenClock = clock;
    }
  };

  return {
    flush: writeNow,
    schedule: () => {
      timer ??= setTimeout(writeNow, PERSIST_INTERVAL_MS);
    },
  };
};

export const writeAtomically = (
  file: string,
  contents: string | Uint8Array
) => {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, contents);
  renameSync(temp, file);
};
