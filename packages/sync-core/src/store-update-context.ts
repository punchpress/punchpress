import {
  areRecordsEqual as isEqual,
  type StoreSchema,
  type UnknownRecord,
} from "@punchpress/store";

export interface RoomStoreMethods<R extends UnknownRecord> {
  delete(recordOrId: R | string): void;
  get(id: string): R | null;
  getAll(): R[];
  put(record: R): void;
}

export class StoreUpdateContext<
  R extends UnknownRecord,
> implements RoomStoreMethods<R> {
  readonly updates = {
    deletes: new Set<string>(),
    puts: {} as Record<string, R>,
  };
  private isClosed = false;
  private readonly schema: StoreSchema<R>;
  private readonly snapshot: Record<string, R>;

  constructor(snapshot: Record<string, R>, schema: StoreSchema<R>) {
    this.snapshot = snapshot;
    this.schema = schema;
  }

  put(record: R) {
    this.assertOpen();
    this.schema.validateRecord(record, this.snapshot[record.id] ?? null);

    if (isEqual(this.snapshot[record.id], record)) {
      delete this.updates.puts[record.id];
    } else {
      this.updates.puts[record.id] = structuredClone(record);
    }

    this.updates.deletes.delete(record.id);
  }

  delete(recordOrId: R | string) {
    this.assertOpen();
    const id = typeof recordOrId === "string" ? recordOrId : recordOrId.id;
    delete this.updates.puts[id];

    if (this.snapshot[id]) {
      this.updates.deletes.add(id);
    }
  }

  get(id: string): R | null {
    this.assertOpen();

    if (Object.hasOwn(this.updates.puts, id)) {
      return structuredClone(this.updates.puts[id]);
    }

    return this.updates.deletes.has(id)
      ? null
      : structuredClone(this.snapshot[id] ?? null);
  }

  getAll(): R[] {
    this.assertOpen();
    const result = Object.values(this.updates.puts);

    for (const [id, record] of Object.entries(this.snapshot)) {
      if (!(
        this.updates.deletes.has(id) || Object.hasOwn(this.updates.puts, id)
      )) {
        result.push(record);
      }
    }

    return structuredClone(result);
  }

  close() {
    this.isClosed = true;
  }

  private assertOpen() {
    if (this.isClosed) {
      throw new Error("StoreUpdateContext is closed");
    }
  }
}
