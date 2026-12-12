import type { UnknownRecord } from "./record-type";
import type { ChangeSource } from "./store";

// Mirrors tldraw `packages/store/src/lib/StoreSideEffects.ts`. Before
// handlers run as each write happens and may rewrite or veto it. After
// handlers run once the outermost `atomic` body returns, inside the same
// transaction, so their writes join the change that triggered them.

type BeforeCreate<R> = (record: R, source: ChangeSource) => R;
type AfterCreate<R> = (record: R, source: ChangeSource) => void;
type BeforeChange<R> = (prev: R, next: R, source: ChangeSource) => R;
type AfterChange<R> = (prev: R, next: R, source: ChangeSource) => void;
type BeforeDelete<R> = (record: R, source: ChangeSource) => false | undefined;
type AfterDelete<R> = (record: R, source: ChangeSource) => void;
type OperationComplete = (source: ChangeSource) => void;

type RecordOf<R extends UnknownRecord, T extends R["typeName"]> = Extract<
  R,
  { typeName: T }
>;

export class StoreSideEffects<R extends UnknownRecord> {
  private readonly afterChange = new Map<string, Set<AfterChange<R>>>();
  private readonly afterCreate = new Map<string, Set<AfterCreate<R>>>();
  private readonly afterDelete = new Map<string, Set<AfterDelete<R>>>();
  private readonly beforeChange = new Map<string, Set<BeforeChange<R>>>();
  private readonly beforeCreate = new Map<string, Set<BeforeCreate<R>>>();
  private readonly beforeDelete = new Map<string, Set<BeforeDelete<R>>>();
  private readonly operationComplete = new Set<OperationComplete>();

  registerBeforeCreateHandler<T extends R["typeName"]>(
    typeName: T,
    handler: BeforeCreate<RecordOf<R, T>>
  ) {
    return register(
      this.beforeCreate,
      typeName,
      handler as unknown as BeforeCreate<R>
    );
  }

  registerAfterCreateHandler<T extends R["typeName"]>(
    typeName: T,
    handler: AfterCreate<RecordOf<R, T>>
  ) {
    return register(this.afterCreate, typeName, handler as AfterCreate<R>);
  }

  registerBeforeChangeHandler<T extends R["typeName"]>(
    typeName: T,
    handler: BeforeChange<RecordOf<R, T>>
  ) {
    return register(
      this.beforeChange,
      typeName,
      handler as unknown as BeforeChange<R>
    );
  }

  registerAfterChangeHandler<T extends R["typeName"]>(
    typeName: T,
    handler: AfterChange<RecordOf<R, T>>
  ) {
    return register(this.afterChange, typeName, handler as AfterChange<R>);
  }

  registerBeforeDeleteHandler<T extends R["typeName"]>(
    typeName: T,
    handler: BeforeDelete<RecordOf<R, T>>
  ) {
    return register(this.beforeDelete, typeName, handler as BeforeDelete<R>);
  }

  registerAfterDeleteHandler<T extends R["typeName"]>(
    typeName: T,
    handler: AfterDelete<RecordOf<R, T>>
  ) {
    return register(this.afterDelete, typeName, handler as AfterDelete<R>);
  }

  registerOperationCompleteHandler(handler: OperationComplete) {
    this.operationComplete.add(handler);
    return () => {
      this.operationComplete.delete(handler);
    };
  }

  handleBeforeCreate(record: R, source: ChangeSource) {
    let next = record;

    for (const handler of this.beforeCreate.get(record.typeName) ?? []) {
      next = handler(next, source);
    }

    return next;
  }

  handleBeforeChange(prev: R, next: R, source: ChangeSource) {
    let result = next;

    for (const handler of this.beforeChange.get(next.typeName) ?? []) {
      result = handler(prev, result, source);
    }

    return result;
  }

  // False when any handler vetoes the delete.
  handleBeforeDelete(record: R, source: ChangeSource) {
    for (const handler of this.beforeDelete.get(record.typeName) ?? []) {
      if (handler(record, source) === false) {
        return false;
      }
    }

    return true;
  }

  handleAfterCreate(record: R, source: ChangeSource) {
    for (const handler of this.afterCreate.get(record.typeName) ?? []) {
      handler(record, source);
    }
  }

  handleAfterChange(prev: R, next: R, source: ChangeSource) {
    for (const handler of this.afterChange.get(next.typeName) ?? []) {
      handler(prev, next, source);
    }
  }

  handleAfterDelete(record: R, source: ChangeSource) {
    for (const handler of this.afterDelete.get(record.typeName) ?? []) {
      handler(record, source);
    }
  }

  handleOperationComplete(source: ChangeSource) {
    for (const handler of [...this.operationComplete]) {
      handler(source);
    }
  }
}

const register = <H>(
  handlers: Map<string, Set<H>>,
  typeName: string,
  handler: H
) => {
  let set = handlers.get(typeName);

  if (!set) {
    set = new Set();
    handlers.set(typeName, set);
  }

  set.add(handler);
  return () => {
    set.delete(handler);
  };
};
