import { useFocusedEditorKeyDown } from "@/embed/use-focused-editor-key-down";
import { useWorkspaceCommand } from "@/platform/desktop-menu/use-workspace-command";
import { shouldIgnoreGlobalShortcutTarget } from "@/platform/shortcut-target";
import { useWorkspace } from "./use-workspace";

export const useTabShortcuts = (closeTab: (id: string) => void) => {
  const { tabs, focusTab } = useWorkspace();
  useFocusedEditorKeyDown((event) => {
    const action = tabShortcut(event);
    if (
      !action ||
      event.defaultPrevented ||
      event.isComposing ||
      shouldIgnoreGlobalShortcutTarget(event.target)
    )
      return;

    event.preventDefault();
    if (action !== "close" || !event.repeat) run(action);
  });
  useWorkspaceCommand((action) => {
    if (action === "close" || action === "previous" || action === "next")
      run(action);
  });
  function run(action: NonNullable<ReturnType<typeof tabShortcut>>) {
    if (action === "close") {
      const active = tabs.find((tab) => tab.isActive && tab.isClosable);
      if (active) closeTab(active.id);
      return;
    }

    const documents = tabs.filter((tab) => tab.kind !== "scratchpad");
    const active = documents.findIndex((tab) => tab.isActive);
    const target = documents.at(tabIndex(action, active, documents.length));
    if (target && !target.isActive) focusTab(target.id);
  }
};

const tabShortcut = (event: KeyboardEvent) => {
  if (event.altKey || event.metaKey === event.ctrlKey) return null;
  if (event.ctrlKey && event.key === "Tab")
    return event.shiftKey ? "previous" : "next";
  if (event.shiftKey) {
    if (event.code === "BracketLeft") return "previous";
    if (event.code === "BracketRight") return "next";
    return null;
  }
  if (event.key.toLowerCase() === "w") return "close";
  const number = Number(event.key);
  return number >= 1 && number <= 9 ? number : null;
};

const tabIndex = (
  action: "previous" | "next" | number,
  active: number,
  count: number
) => {
  if (action === "previous") return active <= 0 ? -1 : active - 1;
  if (action === "next") return active + 1 === count ? 0 : active + 1;
  return action === 9 ? -1 : action - 1;
};
