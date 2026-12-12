import type { UnknownRecord } from "@punchpress/store";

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
