import {
  createMigrationSequence,
  createRecordMigrationSequence,
  type MigrationSequence,
  Store,
  StoreSchema,
  type SerializedStore,
} from "@punchpress/store";
import { AssetRecordType, type AssetRecord } from "./records/asset-record";
import {
  CommentRecordType,
  type CommentRecord,
  CommentThreadRecordType,
  type CommentThreadRecord,
} from "./records/comment-records";
import {
  DocumentRecordType,
  type DocumentRecord,
} from "./records/document-record";
import {
  InstancePresenceRecordType,
  type InstancePresenceRecord,
} from "./records/instance-presence-record";
import { NodeRecordType, type NodeRecord } from "./records/node-record";
import { PageRecordType, type PageRecord } from "./records/page-record";

// tldraw `createTLSchema.ts` + `TLStore.ts`.

export type PunchRecord =
  | AssetRecord
  | CommentRecord
  | CommentThreadRecord
  | DocumentRecord
  | InstancePresenceRecord
  | NodeRecord
  | PageRecord;

export type PunchStore = Store<PunchRecord>;

const recordSequence = (
  recordType: string,
  sequence: Parameters<typeof createRecordMigrationSequence>[0]["sequence"] = []
): MigrationSequence =>
  createRecordMigrationSequence({
    recordType,
    sequence,
    sequenceId: `com.punchpress.${recordType}`,
  });

// Threads get a stable pin number in creation order (tombstones included, so
// numbers never repeat) and no agent work. Store scope: numbering needs every
// thread at once.
const commentThreadMigrations = createMigrationSequence({
  sequence: [
    {
      id: "com.punchpress.comment-thread/1",
      scope: "store",
      up: (store) => {
        const threads = Object.values(store)
          .filter((record) => record.typeName === "comment-thread")
          .sort(
            (a: any, b: any) =>
              a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)
          );

        threads.forEach((thread: any, index) => {
          store[thread.id] = { ...thread, number: index + 1, work: null };
        });
      },
    },
  ],
  sequenceId: "com.punchpress.comment-thread",
});

// Add a migration by appending to the matching sequence; never edit a
// shipped one. Store-scope migrations go in `com.punchpress.store`.
const migrations = [
  createMigrationSequence({ sequence: [], sequenceId: "com.punchpress.store" }),
  recordSequence("document"),
  recordSequence("page"),
  recordSequence("node", [
    // Optional `mask`, `vectorMask`, `clipped`, and `selectionChannels`: no
    // data changes, but the version bump makes older apps refuse files that
    // may use them.
    { id: "com.punchpress.node/1", up: () => undefined },
  ]),
  recordSequence("asset"),
  commentThreadMigrations,
  recordSequence("comment"),
  recordSequence("instance-presence"),
  // Retired with its record type; files saved while it existed still list it.
  createMigrationSequence({
    sequence: [],
    sequenceId: "com.punchpress.agent-presence",
  }),
];

export const createPunchSchema = ({
  migrations: extraMigrations = [],
}: { migrations?: MigrationSequence[] } = {}) => {
  return StoreSchema.create<PunchRecord>(
    {
      asset: AssetRecordType,
      comment: CommentRecordType,
      "comment-thread": CommentThreadRecordType,
      document: DocumentRecordType,
      "instance-presence": InstancePresenceRecordType,
      node: NodeRecordType,
      page: PageRecordType,
    },
    { migrations: [...migrations, ...extraMigrations] }
  );
};

export const punchSchema = createPunchSchema();

export const createPunchStore = (
  initialData?: SerializedStore<PunchRecord>
) => {
  return new Store<PunchRecord>({ initialData, schema: punchSchema });
};
