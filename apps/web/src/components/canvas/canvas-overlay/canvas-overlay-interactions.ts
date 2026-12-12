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
        // Portaled popups (settings popovers, select lists) sit outside the
        // panels but are still app chrome, not canvas.
        "[data-slot='popover-popup']",
        "[data-slot='select-popup']",
      ].join(",")
    )
  );
};

export const shouldDeferSelectionInteraction = (editor: Editor) => {
  return editor.activeTool === "hand" || editor.getState().spacePressed;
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
