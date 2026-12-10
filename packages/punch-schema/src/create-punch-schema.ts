import {
  createMigrationSequence,
  createRecordMigrationSequence,
  type MigrationSequence,
  Store,
  StoreSchema,
  type SerializedStore,
} from "@punchpress/store";
import {
  AgentPresenceRecordType,
  type AgentPresenceRecord,
} from "./records/agent-presence-record";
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
import { NodeRecordType, type NodeRecord } from "./records/node-record";
import { PageRecordType, type PageRecord } from "./records/page-record";

// tldraw `createTLSchema.ts` + `TLStore.ts`.

export type PunchRecord =
  | AgentPresenceRecord
  | AssetRecord
  | CommentRecord
  | CommentThreadRecord
  | DocumentRecord
  | NodeRecord
  | PageRecord;

export type PunchStore = Store<PunchRecord>;

const recordSequence = (recordType: string): MigrationSequence =>
  createRecordMigrationSequence({
    recordType,
    sequence: [],
    sequenceId: `com.punchpress.${recordType}`,
  });

// Add a migration by appending to the matching sequence; never edit a
// shipped one. Store-scope migrations go in `com.punchpress.store`.
const migrations = [
  createMigrationSequence({ sequence: [], sequenceId: "com.punchpress.store" }),
  recordSequence("document"),
  recordSequence("page"),
  recordSequence("node"),
  recordSequence("asset"),
  recordSequence("comment-thread"),
  recordSequence("comment"),
  recordSequence("agent-presence"),
];

export const createPunchSchema = ({
  migrations: extraMigrations = [],
}: { migrations?: MigrationSequence[] } = {}) => {
  return StoreSchema.create<PunchRecord>(
    {
      "agent-presence": AgentPresenceRecordType,
      asset: AssetRecordType,
      comment: CommentRecordType,
      "comment-thread": CommentThreadRecordType,
      document: DocumentRecordType,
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
