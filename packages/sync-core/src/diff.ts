// Mirrors tldraw `sync-core/src/lib/diff.ts`.
import {
  areRecordsEqual as isEqual,
  type RecordsDiff,
  type UnknownRecord,
} from "@punchpress/store";

export const RecordOpType = {
  Patch: "patch",
  Put: "put",
  Remove: "remove",
} as const;

export type RecordOpType = (typeof RecordOpType)[keyof typeof RecordOpType];

export type RecordOp<R extends UnknownRecord> =
  | [typeof RecordOpType.Put, R]
  | [typeof RecordOpType.Patch, ObjectDiff]
  | [typeof RecordOpType.Remove];

export type NetworkDiff<R extends UnknownRecord> = Record<string, RecordOp<R>>;

export const ValueOpType = {
  Append: "append",
  Delete: "delete",
  Patch: "patch",
  Put: "put",
} as const;

export type ValueOpType = (typeof ValueOpType)[keyof typeof ValueOpType];

export type PutOp = [type: typeof ValueOpType.Put, value: unknown];
export type AppendOp = [
  type: typeof ValueOpType.Append,
  value: unknown[] | string,
  offset: number,
];
export type PatchOp = [type: typeof ValueOpType.Patch, diff: ObjectDiff];
export type DeleteOp = [type: typeof ValueOpType.Delete];

export type ValueOp = PutOp | AppendOp | PatchOp | DeleteOp;

export type ObjectDiff = Record<string, ValueOp>;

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

// tldraw diffs `props` and `meta` key by key. Punch Press records keep
// object fields at the top level (node `transform`, `appearance`), so every
// plain-object field diffs one level deep and sibling edits merge.
export const diffRecord = (prev: object, next: object): ObjectDiff | null =>
  diffObject(prev, next, true);

export const applyObjectDiff = <T extends object>(
  object: T,
  objectDiff: ObjectDiff
): T => {
  if (!object || typeof object !== "object") {
    return object;
  }

  const isArray = Array.isArray(object);
  let newObject: any;
  const set = (key: string, value: unknown) => {
    newObject ??= isArray ? [...(object as unknown[])] : { ...object };
    newObject[isArray ? Number(key) : key] = value;
  };

  for (const [key, op] of Object.entries(objectDiff)) {
    // Diffs come off the wire from untrusted peers; `__proto__` would set
    // the record's prototype.
    if (key === "__proto__") {
      continue;
    }

    const current = (object as any)[key];

    switch (op[0]) {
      case ValueOpType.Put: {
        if (!isEqual(current, op[1])) {
          set(key, op[1]);
        }
        break;
      }
      case ValueOpType.Append: {
        const [, value, offset] = op;

        if (
          Array.isArray(current) &&
          Array.isArray(value) &&
          current.length === offset
        ) {
          set(key, [...current, ...value]);
        } else if (
          typeof current === "string" &&
          typeof value === "string" &&
          current.length === offset
        ) {
          set(key, current + value);
        }
        break;
      }
      case ValueOpType.Patch: {
        if (current && typeof current === "object") {
          const patched = applyObjectDiff(current, op[1]);

          if (patched !== current) {
            set(key, patched);
          }
        }
        break;
      }
      case ValueOpType.Delete: {
        if (Object.hasOwn(object, key)) {
          newObject ??= isArray ? [...(object as unknown[])] : { ...object };
          delete newObject[key];
        }
        break;
      }
      default:
        break;
    }
  }

  return newObject ?? object;
};

const diffObject = (
  prev: object,
  next: object,
  isRecord: boolean
): ObjectDiff | null => {
  if (prev === next) {
    return null;
  }

  let result: ObjectDiff | null = null;

  // Own keys only, and `undefined` counts as absent: it does not survive JSON.
  for (const key of Object.keys(prev)) {
    if (key === "__proto__") {
      continue;
    }

    const prevValue = (prev as any)[key];

    if (prevValue === undefined) {
      continue;
    }

    const nextValue = Object.hasOwn(next, key) ? (next as any)[key] : undefined;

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
      (next as any)[key] !== undefined &&
      (!Object.hasOwn(prev, key) || (prev as any)[key] === undefined)
    ) {
      result ??= {};
      result[key] = [ValueOpType.Put, (next as any)[key]];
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
    // Past len/5 changed items, a whole put is cheaper than a patch.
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
