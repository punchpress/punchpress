export const isInputElement = (target: unknown) => {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tag = target.tagName;
  return (
    target.isContentEditable ||
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT"
  );
};

const GLOBAL_SHORTCUT_BLOCKING_SELECTOR = [
  "[role='dialog']",
  "[role='alertdialog']",
  "[data-slot='dialog-backdrop']",
  "[data-slot='dialog-popup']",
  "[data-slot='menu-popup']",
  "[data-slot='menu-positioner']",
].join(",");

const getElementFromTarget = (target: unknown) => {
  if (typeof Element === "undefined") return null;
  if (target instanceof Element) {
    return target;
  }

  if (target instanceof Node) {
    return target.parentElement;
  }

  return null;
};

export const shouldIgnoreGlobalShortcutTarget = (
  target: unknown,
  command?: "history"
) => {
  const element = getElementFromTarget(target);

  if (!element) {
    return false;
  }

  if (isInputElement(element)) return true;
  const blocker = element.closest(GLOBAL_SHORTCUT_BLOCKING_SELECTOR);
  if (!blocker) return false;
  return command !== "history" || !blocker.hasAttribute("data-editor-history");
};
