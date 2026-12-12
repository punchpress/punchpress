import type { UnknownRecord } from "./record-type";

// Mirrors tldraw `packages/store/src/lib/migrate.ts`. Up-only: Punch Press
// has no sync peers on older schema versions to migrate down for.

export type MigrationId = `${string}/${number}`;
export type SerializedStore<R extends UnknownRecord = UnknownRecord> = Record<
  string,
  R
>;

export type Migration = {
  readonly dependsOn?: readonly MigrationId[];
  readonly id: MigrationId;
} & (
  | {
      readonly filter?: (record: UnknownRecord) => boolean;
      readonly scope: "record";
      readonly up: (record: any) => void | UnknownRecord;
    }
  | {
      readonly scope: "store";
      readonly up: (store: SerializedStore) => void | SerializedStore;
    }
);

export interface MigrationSequence {
  retroactive: boolean;
  sequence: Migration[];
  sequenceId: string;
}

export type MigrationFailureReason =
  | "incompatible-subtype"
  | "migration-error"
  | "target-version-too-new"
  | "unknown-type";

export type MigrationResult<T> =
  | { type: "error"; reason: MigrationFailureReason }
  | { type: "success"; value: T };

export const createMigrationSequence = ({
  retroactive = true,
  sequence,
  sequenceId,
}: {
  retroactive?: boolean;
  sequence: Migration[];
  sequenceId: string;
}): MigrationSequence => {
  const migrations = { retroactive, sequence, sequenceId };
  validateMigrations(migrations);
  return migrations;
};

export const createRecordMigrationSequence = (options: {
  filter?: (record: UnknownRecord) => boolean;
  recordType: string;
  retroactive?: boolean;
  sequence: Array<{
    dependsOn?: readonly MigrationId[];
    filter?: (record: UnknownRecord) => boolean;
    id: MigrationId;
    up: (record: any) => void | UnknownRecord;
  }>;
  sequenceId: string;
}) => {
  return createMigrationSequence({
    retroactive: options.retroactive ?? true,
    sequence: options.sequence.map((migration) => ({
      ...migration,
      filter: (record: UnknownRecord) =>
        record.typeName === options.recordType &&
        (migration.filter?.(record) ?? true) &&
        (options.filter?.(record) ?? true),
      scope: "record" as const,
    })),
    sequenceId: options.sequenceId,
  });
};

export const createMigrationIds = <
  const Id extends string,
  const Versions extends Record<string, number>,
>(
  sequenceId: Id,
  versions: Versions
) => {
  return Object.fromEntries(
    Object.entries(versions).map(([key, version]) => [
      key,
      `${sequenceId}/${version}`,
    ])
  ) as { [K in keyof Versions]: `${Id}/${Versions[K]}` };
};

export const parseMigrationId = (id: MigrationId) => {
  const [sequenceId, version] = id.split("/");
  return { sequenceId, version: Number.parseInt(version, 10) };
};

// Topological sort: each migration follows its sequence predecessor and its
// `dependsOn` targets; ties break by id so the order is deterministic.
export const sortMigrations = (migrations: Migration[]): Migration[] => {
  const byId = new Map(
    migrations.map((migration) => [migration.id, migration])
  );
  const dependents = new Map<MigrationId, Set<MigrationId>>();
  const inDegree = new Map<MigrationId, number>();

  for (const migration of migrations) {
    dependents.set(migration.id, new Set());
    inDegree.set(migration.id, 0);
  }

  const addEdge = (from: MigrationId, to: MigrationId) => {
    const set = dependents.get(from);

    if (!set || set.has(to)) {
      return;
    }

    set.add(to);
    inDegree.set(to, (inDegree.get(to) ?? 0) + 1);
  };

  for (const migration of migrations) {
    const { sequenceId, version } = parseMigrationId(migration.id);
    const previousId = `${sequenceId}/${version - 1}` as MigrationId;

    if (byId.has(previousId)) {
      addEdge(previousId, migration.id);
    }

    for (const dependency of migration.dependsOn ?? []) {
      if (byId.has(dependency)) {
        addEdge(dependency, migration.id);
      }
    }
  }

  const ready = migrations.filter(
    (migration) => inDegree.get(migration.id) === 0
  );
  const result: Migration[] = [];

  while (ready.length > 0) {
    ready.sort((a, b) => (a.id < b.id ? -1 : 1));
    const next = ready.shift() as Migration;
    result.push(next);

    for (const dependentId of dependents.get(next.id) ?? []) {
      const degree = (inDegree.get(dependentId) ?? 0) - 1;
      inDegree.set(dependentId, degree);

      if (degree === 0) {
        ready.push(byId.get(dependentId) as Migration);
      }
    }
  }

  if (result.length !== migrations.length) {
    throw new Error("Circular dependency in migrations.");
  }

  return result;
};

const validateMigrations = (migrations: MigrationSequence) => {
  if (!migrations.sequenceId || migrations.sequenceId.includes("/")) {
    throw new Error(`Invalid sequenceId: ${migrations.sequenceId}`);
  }

  migrations.sequence.forEach((migration, index) => {
    const expected = `${migrations.sequenceId}/${index + 1}`;

    if (migration.id !== expected) {
      throw new Error(
        `Expected migration ${expected} but got ${migration.id}.`
      );
    }
  });
};
