import {
  areRecordsEqual as isEqual,
  type RecordsDiff,
  type UnknownRecord,
} from "@punchpress/store";
import {
  type AppendOp,
  type NetworkDiff,
  type ObjectDiff,
  type PatchOp,
  type PutOp,
  RecordOpType,
  type ValueOp,
  ValueOpType,
} from "./diff-types";

export { applyObjectDiff } from "./apply-object-diff";
export type {
  AppendOp,
  DeleteOp,
  NetworkDiff,
  ObjectDiff,
  PatchOp,
  PutOp,
  RecordOp,
  ValueOp,
} from "./diff-types";
export { RecordOpType, ValueOpType } from "./diff-types";

export const getNetworkDiff = <R extends UnknownRecord>(
  diff: RecordsDiff<R>
): NetworkDiff<R> | null => {
  let result: NetworkDiff<R> | null = null;

  for (const [id, record] of Object.entries(diff.added)) {
    result ??= {};
    result[id] = [RecordOpType.Put, record];
  }

  for (const [from, to] of Object.values(diff.updated)) {
    const patch = diffRecord(from, to);

    if (patch) {
      result ??= {};
      result[to.id] = [RecordOpType.Patch, patch];
    }
  }

  for (const id of Object.keys(diff.removed)) {
    result ??= {};
    result[id] = [RecordOpType.Remove];
  }

  return result;
};

export const diffRecord = (prev: object, next: object): ObjectDiff | null =>
  diffObject(prev, next, true);

const diffObject = (
  prev: object,
  next: object,
  isRecord: boolean
): ObjectDiff | null => {
  if (prev === next) {
    return null;
  }

  const prevRecord = prev as Record<string, unknown>;
  const nextRecord = next as Record<string, unknown>;
  let result: ObjectDiff | null = null;

  for (const key of Object.keys(prev)) {
    if (key === "__proto__") {
      continue;
    }

    const prevValue = prevRecord[key];

    if (prevValue === undefined) {
      continue;
    }

    const nextValue = Object.hasOwn(next, key) ? nextRecord[key] : undefined;

    if (nextValue === undefined) {
      result ??= {};
      result[key] = [ValueOpType.Delete];
      continue;
    }

    if (
      (isRecord && isPlainObject(prevValue) && isPlainObject(nextValue)) ||
      (Array.isArray(prevValue) && Array.isArray(nextValue)) ||
      (typeof prevValue === "string" && typeof nextValue === "string")
    ) {
      const diff = diffValue(prevValue, nextValue);

      if (diff) {
        result ??= {};
        result[key] = diff;
      }
    } else if (!isEqual(prevValue, nextValue)) {
      result ??= {};
      result[key] = [ValueOpType.Put, nextValue];
    }
  }

  for (const key of Object.keys(next)) {
    if (key === "__proto__") {
      continue;
    }

    if (
      nextRecord[key] !== undefined &&
      (!Object.hasOwn(prev, key) || prevRecord[key] === undefined)
    ) {
      result ??= {};
      result[key] = [ValueOpType.Put, nextRecord[key]];
    }
  }

  return result;
};

const diffValue = (valueA: unknown, valueB: unknown): ValueOp | null => {
  if (Object.is(valueA, valueB)) {
    return null;
  }

  if (Array.isArray(valueA) && Array.isArray(valueB)) {
    return diffArray(valueA, valueB);
  }

  if (typeof valueA === "string" && typeof valueB === "string") {
    return valueB.startsWith(valueA)
      ? [ValueOpType.Append, valueB.slice(valueA.length), valueA.length]
      : [ValueOpType.Put, valueB];
  }

  if (
    !(valueA && valueB) ||
    typeof valueA !== "object" ||
    typeof valueB !== "object" ||
    Array.isArray(valueA) !== Array.isArray(valueB)
  ) {
    return isEqual(valueA, valueB) ? null : [ValueOpType.Put, valueB];
  }

  const diff = diffObject(valueA, valueB, false);
  return diff ? [ValueOpType.Patch, diff] : null;
};

const diffArray = (
  prevArray: unknown[],
  nextArray: unknown[]
): PutOp | AppendOp | PatchOp | null => {
  if (Object.is(prevArray, nextArray)) {
    return null;
  }

  if (prevArray.length === nextArray.length) {
    const maxPatchIndexes = Math.max(prevArray.length / 5, 1);
    const toPatchIndexes: number[] = [];

    for (let i = 0; i < prevArray.length; i++) {
      if (!isEqual(prevArray[i], nextArray[i])) {
        toPatchIndexes.push(i);

        if (toPatchIndexes.length > maxPatchIndexes) {
          return [ValueOpType.Put, nextArray];
        }
      }
    }

    if (toPatchIndexes.length === 0) {
      return null;
    }

    const diff: ObjectDiff = {};

    for (const i of toPatchIndexes) {
      const prevItem = prevArray[i];
      const nextItem = nextArray[i];

      if (!(prevItem && nextItem)) {
        diff[i] = [ValueOpType.Put, nextItem];
      } else if (typeof prevItem === "object" && typeof nextItem === "object") {
        const op = diffValue(prevItem, nextItem);

        if (op) {
          diff[i] = op;
        }
      } else {
        diff[i] = [ValueOpType.Put, nextItem];
      }
    }

    return [ValueOpType.Patch, diff];
  }

  for (let i = 0; i < prevArray.length; i++) {
    if (!isEqual(prevArray[i], nextArray[i])) {
      return [ValueOpType.Put, nextArray];
    }
  }

  return [
    ValueOpType.Append,
    nextArray.slice(prevArray.length),
    prevArray.length,
  ];
};

const isPlainObject = (value: unknown) =>
  !!value && typeof value === "object" && !Array.isArray(value);
