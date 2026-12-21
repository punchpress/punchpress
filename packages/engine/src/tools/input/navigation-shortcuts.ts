import type { Editor } from "../../editor";

const fits = {
  Digit0: "actual",
  Digit1: "all",
  Digit2: "selection",
  Digit3: "frame",
} as const;

export const navigationShortcut = (editor: Editor, event: KeyboardEvent) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented)
    return false;
  const action = event.shiftKey
    ? fits[event.code as keyof typeof fits]
    : event.key === "=" || event.code === "NumpadAdd"
      ? "in"
      : event.key === "-"
        ? "out"
        : null;
  if (!action) return false;
  event.preventDefault();
  editor.viewport.navigate(action);
  return true;
};
