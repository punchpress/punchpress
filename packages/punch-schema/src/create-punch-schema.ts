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

// WARNING: Only append migrations, as <sequenceId>/<n>, with no down. Edit a shipped one and files already past it never get the change (2026-12).
// WARNING: Keep a retired sequence registered, empty. Drop it and files that used it fail as saved by a newer version (2026-12).
const migrations = [
  createMigrationSequence({ sequence: [], sequenceId: "com.punchpress.store" }),
  recordSequence("document"),
  recordSequence("page"),
  recordSequence("node"),
  recordSequence("asset"),
  recordSequence("comment-thread"),
  recordSequence("comment"),
  recordSequence("instance-presence"),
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
