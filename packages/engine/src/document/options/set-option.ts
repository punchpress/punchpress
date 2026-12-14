import type { Editor } from "../../editor";
import {
  getPropertyDescriptor,
  setSelectionProperty,
  setSelectionPropertyPerNode,
} from "../../selection";
import type { OptionScope, OptionScrub } from "./option-types";
import { isInvalidOptionValue, parseOptionValue } from "./parse-option-value";
import { getSelectionOptions } from "./selection-options";
import { getToolOption } from "./tool-options";

export const setOption = (
  editor: Editor,
  scope: OptionScope,
  id: string,
  value: unknown
) => {
  if (scope === "tool") {
    const option = getToolOption(editor, editor.tools.active, id);
    const parsed = option ? parseOptionValue(option.spec, value) : undefined;

    if (option && !isInvalidOptionValue(parsed)) {
      option.set(editor, parsed);
    }
    return;
  }

  const scrub = openScrubs.get(editor);

  if (scrub && scrub.optionId !== undefined && scrub.optionId !== id) {
    commitOpenOptionScrub(editor);
  }

  const option = getSelectionOptions(editor)
    .flatMap((group) => group.options)
    .find((state) => state.spec.id === id);
  const parsed = option ? parseOptionValue(option.spec, value) : undefined;

  if (!option || isInvalidOptionValue(parsed)) {
    return;
  }

  const write = openScrubs.get(editor);

  if (write) {
    write.isWriting = true;
  }

  try {
    writeSelectionOption(editor, id, parsed);
  } finally {
    if (write) {
      write.isWriting = false;
    }
  }
};

const writeSelectionOption = (editor: Editor, id: string, parsed: unknown) => {
  if (id === "fillColor") {
    if (typeof parsed === "string") {
      editor.appearance.updateLayer(
        { index: 0, list: "fills" },
        { color: parsed }
      );
    }
    return;
  }

  const descriptor = getPropertyDescriptor(id);

  if (descriptor?.fromOption) {
    setSelectionPropertyPerNode(editor, id, (node) =>
      descriptor.fromOption?.(parsed, node)
    );
    return;
  }

  setSelectionProperty(editor, id, parsed);
};

interface OpenScrub {
  isWriting: boolean;
  mark: string | null;
  optionId: string | undefined;
}

const openScrubs = new WeakMap<object, OpenScrub>();

const NOOP_SCRUB: OptionScrub = {
  cancel: () => undefined,
  commit: () => undefined,
};

export const beginOptionScrub = (
  editor: Editor,
  scope: OptionScope = "selection",
  optionId?: string
): OptionScrub => {
  if (scope === "tool") {
    return NOOP_SCRUB;
  }

  commitOpenOptionScrub(editor);
  const scrub: OpenScrub = {
    isWriting: false,
    mark: editor.history.mark("option-scrub"),
    optionId,
  };
  openScrubs.set(editor, scrub);

  const finish = (settle: (mark: string | null) => void) => {
    if (openScrubs.get(editor) !== scrub) {
      return;
    }

    openScrubs.delete(editor);
    settle(scrub.mark);
  };

  return {
    cancel: () => finish((mark) => editor.history.revertToMark(mark)),
    commit: () => finish((mark) => editor.history.commit(mark)),
  };
};

export const commitOpenOptionScrub = (editor: Editor) => {
  const scrub = openScrubs.get(editor);

  if (scrub && !scrub.isWriting) {
    openScrubs.delete(editor);
    editor.history.commit(scrub.mark);
  }
};
