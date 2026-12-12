import {
  type InstancePresenceRecord,
  InstancePresenceRecordType,
} from "@punchpress/punch-schema";
import type { EditorStoreState } from "../document/state/store/editor-store-types";
import type { Editor } from "../editor";

export interface PresenceUser {
  id: string;
  name: string;
  color: string;
}

export interface PresenceState {
  get(): InstancePresenceRecord;
  subscribe(listener: () => void): () => void;
}

// tldraw `createPresenceStateDerivation`, without signals: the person's
// presence from the editor's pointer and selection. `get` rebuilds only
// when either changed, and that change is the last activity.
export const createPresenceState = (
  editor: Editor,
  user: PresenceUser
): PresenceState => {
  let record: InstancePresenceRecord | null = null;

  const get = () => {
    const cursor = editor.pointer;
    const selectedNodeIds = editor.selectedNodeIds;

    if (
      record &&
      sameCursor(record.cursor, cursor) &&
      record.selectedNodeIds === selectedNodeIds
    ) {
      return record;
    }

    record = InstancePresenceRecordType.create({
      color: user.color,
      cursor,
      id: `instance-presence:${user.id}`,
      kind: "person",
      lastActivityTimestamp: Date.now(),
      selectedNodeIds,
      userId: user.id,
      userName: user.name,
    });
    return record;
  };

  const subscribe = (listener: () => void) => {
    const unsubscribePointer = editor.subscribePointer(listener);
    const unsubscribeSelection = editor.sessionStore.subscribe(
      (state: EditorStoreState, previous: EditorStoreState) => {
        if (state.selectedNodeIds !== previous.selectedNodeIds) {
          listener();
        }
      }
    );

    return () => {
      unsubscribePointer();
      unsubscribeSelection();
    };
  };

  return { get, subscribe };
};

const sameCursor = (
  a: InstancePresenceRecord["cursor"],
  b: InstancePresenceRecord["cursor"]
) => a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y);
