import type { UnknownRecord } from "./record-type";
import { createEmptyRecordsDiff, type RecordsDiff } from "./records-diff";
import type { StoreSchema } from "./store-schema";
import type { StoreSideEffects } from "./store-side-effects";
import type { ChangeSource } from "./store-types";

const MAX_AFTER_EVENTS = 10_000;

export interface StoreWriteContext<R extends UnknownRecord> {
  get: (id: string) => R | undefined;
  getDraft: () => Record<string, R>;
  isStrict: () => boolean;
  queueAfter: (event: () => void) => void;
  runCallbacks: () => boolean;
  schema: StoreSchema<R>;
  sideEffects: StoreSideEffects<R>;
  source: ChangeSource;
}

const runBeforeWrite = <R extends UnknownRecord>(
  context: StoreWriteContext<R>,
  before: R | null,
  input: R
) => {
  if (!context.runCallbacks()) {
    return input;
  }

  return before
    ? context.sideEffects.handleBeforeChange(before, input, context.source)
    : context.sideEffects.handleBeforeCreate(input, context.source);
};

export const applyPutToDraft = <R extends UnknownRecord>(
  context: StoreWriteContext<R>,
  records: readonly R[]
): RecordsDiff<R> => {
  const diff = createEmptyRecordsDiff<R>();
  const { sideEffects, source } = context;

  for (const input of records) {
    const before = context.get(input.id) ?? null;
    const candidate = runBeforeWrite(context, before, input);
    const record = context.schema.validateRecord(candidate, before, {
      strict: context.isStrict(),
    });

    if (record === before) {
      continue;
    }

    context.getDraft()[record.id] = record;

    if (diff.added[record.id]) {
      diff.added[record.id] = record;
    } else if (before) {
      diff.updated[record.id] = [
        diff.updated[record.id]?.[0] ?? before,
        record,
      ];
      context.queueAfter(() =>
        sideEffects.handleAfterChange(before, record, source)
      );
    } else {
      diff.added[record.id] = record;
      context.queueAfter(() => sideEffects.handleAfterCreate(record, source));
    }
  }

  return diff;
};

export const applyRemoveToDraft = <R extends UnknownRecord>(
  context: StoreWriteContext<R>,
  ids: readonly string[]
): RecordsDiff<R> => {
  const diff = createEmptyRecordsDiff<R>();
  const { sideEffects, source } = context;

  for (const id of ids) {
    const record = context.get(id);

    if (
      !record ||
      (context.runCallbacks() &&
        !sideEffects.handleBeforeDelete(record, source))
    ) {
      continue;
    }

    delete context.getDraft()[id];
    diff.removed[id] = record;
    context.queueAfter(() => sideEffects.handleAfterDelete(record, source));
  }

  return diff;
};

export const drainStoreAfterEvents = (afterEvents: (() => void)[]) => {
  let remaining = MAX_AFTER_EVENTS;

  while (afterEvents.length > 0) {
    remaining -= 1;

    if (remaining < 0) {
      throw new Error("Store side effects did not settle (handler loop?).");
    }

    afterEvents.shift()?.();
  }
};
