import type { Editor } from "@punchpress/engine";

interface SessionChannel {
  listeners: Set<() => void>;
  unsubscribe: (() => void) | null;
}

const channelsByEditor = new WeakMap<Editor, SessionChannel>();

const isViewportOnlyChange = (
  state: Record<string, unknown>,
  previousState: Record<string, unknown>
): boolean => {
  if (state.viewport === previousState.viewport) {
    return false;
  }

  for (const key of Object.keys(state)) {
    if (key !== "viewport" && state[key] !== previousState[key]) {
      return false;
    }
  }

  return true;
};

export const subscribeEditorSession = (
  editor: Editor,
  listener: () => void
): (() => void) => {
  let channel = channelsByEditor.get(editor);

  if (!channel) {
    channel = { listeners: new Set(), unsubscribe: null };
    channelsByEditor.set(editor, channel);
  }

  channel.listeners.add(listener);

  if (!channel.unsubscribe) {
    const activeChannel = channel;
    activeChannel.unsubscribe = editor.sessionStore.subscribe(
      (state, previousState) => {
        if (
          isViewportOnlyChange(
            state as unknown as Record<string, unknown>,
            previousState as unknown as Record<string, unknown>
          )
        ) {
          return;
        }

        for (const activeListener of activeChannel.listeners) {
          activeListener();
        }
      }
    );
  }

  return () => {
    channel.listeners.delete(listener);

    if (channel.listeners.size === 0 && channel.unsubscribe) {
      channel.unsubscribe();
      channel.unsubscribe = null;
    }
  };
};
