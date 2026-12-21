import type { DesktopEditorCommand } from "@punchpress/desktop-ipc";
import { shouldIgnoreGlobalShortcutTarget } from "@punchpress/engine";
import { useContainer } from "@/embed/container-context";
import { isEditorModalBlocking } from "@/embed/use-editor-modal-blocking";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";

type Action = Extract<DesktopEditorCommand, { type: "workspace" }>["action"];

export const useWorkspaceCommand = (run: (action: Action) => void) => {
  const container = useContainer();
  useElectronIpcEvent(window.electron?.editorCommands?.onCommand, (command) => {
    if (
      command.type !== "workspace" ||
      isEditorModalBlocking(container) ||
      document.querySelector('[role="dialog"],[role="alertdialog"]')
    )
      return;
    if (
      (command.action === "close" ||
        command.action === "next" ||
        command.action === "previous" ||
        command.action === "commands") &&
      shouldIgnoreGlobalShortcutTarget(document.activeElement)
    )
      return;
    run(command.action);
  });
};
