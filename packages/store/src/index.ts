// biome-ignore lint/performance/noBarrelFile: package root public API

export type { IndexKey } from "./fractional-index";
export {
  compareIndexKeys,
  getIndexBetween,
  getIndicesBetween,
  isValidIndexKey,
  ZERO_INDEX_KEY,
} from "./fractional-index";
export type {
  Migration,
  MigrationFailureReason,
  MigrationId,
  MigrationResult,
  MigrationSequence,
  SerializedStore,
} from "./migrate";
export {
  createMigrationIds,
  createMigrationSequence,
  createRecordMigrationSequence,
  parseMigrationId,
  sortMigrations,
} from "./migrate";
export type {
  BaseRecord,
  RecordScope,
  RecordValidator,
  UnknownRecord,
} from "./record-type";
export {
  areRecordsEqual,
  createRecordType,
  MAIN_LANE,
  RecordType,
} from "./record-type";
export type { RecordsDiff } from "./records-diff";
export {
  createEmptyRecordsDiff,
  filterRecordsDiff,
  isRecordsDiffEmpty,
  reverseRecordsDiff,
  squashRecordDiffs,
  squashRecordDiffsMutable,
} from "./records-diff";
export type {
  ApplyDiffOptions,
  AtomicOptions,
  ChangeSource,
  HistoryEntry,
  LaneOptions,
  StoreListener,
  StoreListenerFilters,
} from "./store";
export { Store } from "./store";
export type { SerializedSchema, StoreSnapshot } from "./store-schema";
export { StoreSchema } from "./store-schema";
export { StoreSideEffects } from "./store-side-effects";
