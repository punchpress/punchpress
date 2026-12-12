import {
  type Migration,
  type MigrationResult,
  type MigrationSequence,
  type SerializedStore,
  sortMigrations,
} from "./migrate";
import type { RecordType, UnknownRecord } from "./record-type";

// Mirrors tldraw `packages/store/src/lib/StoreSchema.ts` (schemaVersion 2).

export interface SerializedSchema {
  schemaVersion: 2;
  sequences: Record<string, number>;
}

export interface StoreSnapshot<R extends UnknownRecord = UnknownRecord> {
  schema: SerializedSchema;
  store: SerializedStore<R>;
}

export class StoreSchema<R extends UnknownRecord> {
  readonly migrations: Record<string, MigrationSequence>;
  readonly sortedMigrations: Migration[];
  readonly types: Record<string, RecordType<R>>;

  static create<R extends UnknownRecord>(
    types: Record<string, RecordType<any>>,
    options: { migrations?: MigrationSequence[] } = {}
  ) {
    return new StoreSchema<R>(types, options.migrations ?? []);
  }

  private constructor(
    types: Record<string, RecordType<R>>,
    migrations: MigrationSequence[]
  ) {
    this.types = types;
    this.migrations = Object.fromEntries(
      migrations.map((sequence) => [sequence.sequenceId, sequence])
    );
    this.sortedMigrations = sortMigrations(
      migrations.flatMap((sequence) => sequence.sequence)
    );
  }

  getType(typeName: string) {
    return Object.hasOwn(this.types, typeName) ? this.types[typeName] : null;
  }

  validateRecord(record: R, recordBefore: R | null, { strict = true } = {}): R {
    const recordType = this.getType(record?.typeName);

    if (!recordType) {
      throw new Error(`Missing definition for record type ${record?.typeName}`);
    }

    return recordType.validate(record, recordBefore ?? undefined, { strict });
  }

  serialize(): SerializedSchema {
    return {
      schemaVersion: 2,
      sequences: Object.fromEntries(
        Object.values(this.migrations).map(({ sequence, sequenceId }) => [
          sequenceId,
          sequence.at(-1) ? Number(sequence.at(-1)?.id.split("/")[1]) : 0,
        ])
      ),
    };
  }

  getMigrationsSince(
    persisted: SerializedSchema
  ): { ok: true; value: Migration[] } | { ok: false; error: string } {
    if (persisted?.schemaVersion !== 2 || !persisted.sequences) {
      return { error: "Unsupported schema version.", ok: false };
    }

    const include = new Set<string>();

    for (const [sequenceId, sequence] of Object.entries(this.migrations)) {
      const theirVersion = persisted.sequences[sequenceId];

      if (theirVersion === undefined) {
        if (sequence.retroactive) {
          for (const migration of sequence.sequence) {
            include.add(migration.id);
          }
        }

        continue;
      }

      if (theirVersion > sequence.sequence.length) {
        return { error: `${sequenceId} is newer than this app.`, ok: false };
      }

      for (const migration of sequence.sequence.slice(theirVersion)) {
        include.add(migration.id);
      }
    }

    for (const sequenceId of Object.keys(persisted.sequences)) {
      if (!this.migrations[sequenceId]) {
        return {
          error: `Unknown migration sequence ${sequenceId}.`,
          ok: false,
        };
      }
    }

    return {
      ok: true,
      value: this.sortedMigrations.filter((migration) =>
        include.has(migration.id)
      ),
    };
  }

  migratePersistedRecord(
    record: R,
    persisted: SerializedSchema
  ): MigrationResult<R> {
    const migrations = this.getMigrationsSince(persisted);

    if (!migrations.ok) {
      return { reason: "target-version-too-new", type: "error" };
    }

    if (migrations.value.some((migration) => migration.scope !== "record")) {
      return { reason: "target-version-too-new", type: "error" };
    }

    try {
      let next = structuredClone(record);

      for (const migration of migrations.value) {
        if (migration.scope !== "record") {
          continue;
        }

        if (migration.filter && !migration.filter(next)) {
          continue;
        }

        next = (migration.up(next) as R | undefined) ?? next;
      }

      return { type: "success", value: next };
    } catch (error) {
      console.error("Error migrating record", error);
      return { reason: "migration-error", type: "error" };
    }
  }

  migrateStoreSnapshot(
    snapshot: StoreSnapshot<R>
  ): MigrationResult<SerializedStore<R>> {
    const migrations = this.getMigrationsSince(snapshot.schema);

    if (!migrations.ok) {
      return { reason: "target-version-too-new", type: "error" };
    }

    try {
      let store = structuredClone(snapshot.store) as SerializedStore;

      for (const migration of migrations.value) {
        if (migration.scope === "store") {
          store = (migration.up(store) as SerializedStore | undefined) ?? store;
          continue;
        }

        for (const [id, record] of Object.entries(store)) {
          if (migration.filter && !migration.filter(record)) {
            continue;
          }

          const next =
            (migration.up(record) as UnknownRecord | undefined) ?? record;

          if (next.id !== id) {
            delete store[id];
          }

          store[next.id] = next;
        }
      }

      return { type: "success", value: store as SerializedStore<R> };
    } catch (error) {
      console.error("Error migrating store", error);
      return { reason: "migration-error", type: "error" };
    }
  }
}
