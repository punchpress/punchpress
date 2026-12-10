import {
  setSelectionProperty,
  setSelectionPropertyPerNode,
} from "../inspection/selection-properties";
import { getPropertyDescriptor } from "../inspection/property-descriptors";
import type { OptionScope, OptionScrub } from "./option-types";
import { isInvalidOptionValue, parseOptionValue } from "./parse-option-value";
import { getSelectionOptions } from "./selection-options";
import { getToolOption } from "./tool-options";

// Sets one option after parsing it against the spec the host was shown.
// Invalid input and options absent for the current state are ignored.
export const setOption = (
  editor,
  scope: OptionScope,
  id: string,
  value: unknown
) => {
  if (scope === "tool") {
    const option = getToolOption(editor.activeTool, id);
    const parsed = option ? parseOptionValue(option.spec, value) : undefined;

    if (option && !isInvalidOptionValue(parsed)) {
      option.set(editor, parsed);
    }
    return;
  }

  const option = getSelectionOptions(editor)
    .flatMap((group) => group.options)
    .find((state) => state.spec.id === id);
  const parsed = option ? parseOptionValue(option.spec, value) : undefined;

  if (!option || isInvalidOptionValue(parsed)) {
    return;
  }

  if (id === "fillColor") {
    editor.updateAppearanceLayer(
      { index: 0, list: "fills" },
      { color: parsed }
    );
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

const openScrubs = new WeakMap<object, { mark: unknown }>();

const NOOP_SCRUB: OptionScrub = {
  cancel: () => undefined,
  commit: () => undefined,
};

// Selection writes between begin and commit preview live and land as one
// undo step; cancel restores the values from before the scrub. Tool options
// never touch history.
export const beginOptionScrub = (
  editor,
  scope: OptionScope = "selection"
): OptionScrub => {
  if (scope === "tool") {
    return NOOP_SCRUB;
  }

  commitOpenOptionScrub(editor);
  const scrub = { mark: editor.markHistoryStep("option-scrub") };
  openScrubs.set(editor, scrub);

  const finish = (settle: (mark: unknown) => void) => {
    if (openScrubs.get(editor) !== scrub) {
      return;
    }

    openScrubs.delete(editor);
    settle(scrub.mark);
  };

  return {
    cancel: () => finish((mark) => editor.revertToMark(mark)),
    commit: () => finish((mark) => editor.commitHistoryStep(mark)),
  };
};

// A scrub left open (its control unmounted mid-drag) must not keep undo
// coalescing; blur and history commands settle it first.
export const commitOpenOptionScrub = (editor) => {
  const scrub = openScrubs.get(editor);

  if (scrub) {
    openScrubs.delete(editor);
    editor.commitHistoryStep(scrub.mark);
  }
};
