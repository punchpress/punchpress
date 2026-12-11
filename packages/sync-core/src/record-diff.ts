// Mirrors tldraw `sync-core/src/lib/recordDiff.ts`.
import type { RecordType, UnknownRecord } from "@punchpress/store";
import { applyObjectDiff, diffRecord, type ObjectDiff } from "./diff";
import { SyncError, SyncErrorCloseEventReason } from "./sync-client";

export const diffAndValidateRecord = <R extends UnknownRecord>(
  prevState: R,
  newState: R,
  recordType: RecordType<R>
) => {
  const diff = diffRecord(prevState, newState);

  if (!diff) {
    return;
  }

  validateRecord(newState, recordType);
  return diff;
};

export const applyAndDiffRecord = <R extends UnknownRecord>(
  prevState: R,
  diff: ObjectDiff,
  recordType: RecordType<R>
): [ObjectDiff, R] | undefined => {
  const newState = applyObjectDiff(prevState, diff);

  if (newState === prevState) {
    return;
  }

  const actualDiff = diffAndValidateRecord(prevState, newState, recordType);
  return actualDiff ? [actualDiff, newState] : undefined;
};

// Records off the wire are untrusted: always the full validator.
export const validateRecord = <R extends UnknownRecord>(
  state: R,
  recordType: RecordType<R>
) => {
  try {
    recordType.validate(state, undefined, { strict: true });
  } catch (error) {
    throw new SyncError(
      error instanceof Error ? error.message : String(error),
      SyncErrorCloseEventReason.INVALID_RECORD
    );
  }
};
