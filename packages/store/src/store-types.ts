import type { RecordScope, UnknownRecord } from "./record-type";
import type { RecordsDiff } from "./records-diff";

export type ChangeSource = "remote" | "user";

export interface HistoryEntry<R extends UnknownRecord> {
  changes: RecordsDiff<R>;
  source: ChangeSource;
}

export type StoreListener<R extends UnknownRecord> = (
  entry: HistoryEntry<R>
) => void;

export interface AtomicOptions {
  runCallbacks?: boolean;
}

export interface ApplyDiffOptions extends AtomicOptions {
  strict?: boolean;
}

export interface LaneOptions {
  lane?: string;
}

export interface StoreListenerFilters {
  scope: RecordScope | "all";
  source: ChangeSource | "all";
}

export type HistoryInterceptor<R extends UnknownRecord> = (
  entry: HistoryEntry<R>,
  source: ChangeSource
) => void;

export interface StoreListenerRegistration<R extends UnknownRecord> {
  filters: StoreListenerFilters;
  onHistory: StoreListener<R>;
}
