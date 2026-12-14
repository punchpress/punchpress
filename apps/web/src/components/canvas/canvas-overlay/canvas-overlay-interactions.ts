import type { Editor } from "@punchpress/engine";

export const shouldBlockSelectionStart = (target: EventTarget | null) => {
  if (!(target instanceof Element)) {
    return false;
  }

  if (target.closest(".canvas-node")) {
    return false;
  }

  return Boolean(
    target.closest(
      [
        "button",
        "input",
        "select",
        "textarea",
        "[contenteditable='true']",
        "[role='button']",
        "[role='menu']",
        "[role='menuitem']",
        "aside",
        "header",
        "[data-layers-panel]",
        "[data-titlebar]",
        "[data-slot='rail']",
        "[role='toolbar']",
        "[role='dialog']",
        "[data-slot='popover-popup']",
        "[data-slot='select-popup']",
      ].join(",")
    )
  );
};

export const shouldDeferSelectionInteraction = (editor: Editor) => {
  return editor.tools.active === "hand" || editor.getState().spacePressed;
};

export const canStartSelectionInteraction = (
  editor: Editor,
  event: { button: number },
  isEnabled: boolean
) => {
  return (
    !shouldDeferSelectionInteraction(editor) && event.button === 0 && isEnabled
  );
};
