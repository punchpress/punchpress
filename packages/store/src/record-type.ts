// Mirrors tldraw `packages/store/src/lib/RecordType.ts` without signals or
// ephemeral keys.

export interface BaseRecord<TypeName extends string = string> {
  readonly id: string;
  readonly typeName: TypeName;
}

export type UnknownRecord = BaseRecord;

export type RecordScope = "document" | "session" | "presence";

export interface RecordValidator<R> {
  validate: (value: unknown) => R;
}

export const MAIN_LANE = "main";

export class RecordType<R extends UnknownRecord> {
  readonly createDefaultProperties: () => Partial<Omit<R, "id" | "typeName">>;
  readonly envelopeValidator: RecordValidator<R> | null;
  readonly lane: string;
  readonly scope: RecordScope;
  readonly typeName: R["typeName"];
  readonly validator: RecordValidator<R>;

  constructor(
    typeName: R["typeName"],
    config: {
      createDefaultProperties?: () => Partial<Omit<R, "id" | "typeName">>;
      // Cheaper check for local writes; `validator` still runs on snapshots,
      // files and remote merges.
      envelopeValidator?: RecordValidator<R>;
      // Document records split into lanes that save together but snapshot,
      // load and undo apart (comments live beside the drawing, not in it).
      lane?: string;
      scope?: RecordScope;
      validator: RecordValidator<R>;
    }
  ) {
    this.envelopeValidator = config.envelopeValidator ?? null;
    this.typeName = typeName;
    this.createDefaultProperties =
      config.createDefaultProperties ?? (() => ({}));
    this.lane = config.lane ?? MAIN_LANE;
    this.scope = config.scope ?? "document";
    this.validator = config.validator;
  }

  create(properties: Partial<Omit<R, "typeName">> = {}): R {
    return {
      ...this.createDefaultProperties(),
      id: properties.id ?? this.createId(),
      ...properties,
      typeName: this.typeName,
    } as R;
  }

  createId(customId?: string) {
    return `${this.typeName}:${customId ?? createRandomId()}`;
  }

  isId(id: unknown): id is R["id"] {
    return typeof id === "string" && id.startsWith(`${this.typeName}:`);
  }

  isInstance(record: unknown): record is R {
    return (
      !!record &&
      typeof record === "object" &&
      (record as UnknownRecord).typeName === this.typeName
    );
  }

  // Returns `recordBefore` when the record did not change, like tldraw's
  // `validateUsingKnownGoodVersion`, so callers can skip no-op writes.
  validate(record: unknown, recordBefore?: R, { strict = true } = {}): R {
    if (recordBefore && areRecordsEqual(recordBefore, record)) {
      return recordBefore;
    }

    return (
      strict ? this.validator : (this.envelopeValidator ?? this.validator)
    ).validate(record);
  }
}

export const createRecordType = <R extends UnknownRecord>(
  typeName: R["typeName"],
  config: ConstructorParameters<typeof RecordType<R>>[1]
) => new RecordType<R>(typeName, config);

// Deep equality with JSON semantics: a key holding `undefined` counts as
// absent, since records serialize that way.
export const areRecordsEqual = (a: unknown, b: unknown): boolean => {
  if (a === b) {
    return true;
  }

  if (!(a && b && typeof a === "object" && typeof b === "object")) {
    return false;
  }

  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }

  if (Array.isArray(a)) {
    return (
      a.length === (b as unknown[]).length &&
      a.every((value, index) => areRecordsEqual(value, (b as unknown[])[index]))
    );
  }

  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;

  for (const key in left) {
    if (left[key] !== undefined && !areRecordsEqual(left[key], right[key])) {
      return false;
    }
  }

  for (const key in right) {
    if (right[key] !== undefined && left[key] === undefined) {
      return false;
    }
  }

  return true;
};

const createRandomId = () => {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
};
