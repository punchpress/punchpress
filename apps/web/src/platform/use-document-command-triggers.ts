import type { DesktopDocumentCommand } from "@punchpress/desktop-ipc";
import { shouldIgnoreGlobalShortcutTarget } from "@punchpress/engine";
import { useEffect, useEffectEvent } from "react";
import { useFocusedEditorKeyDown } from "@/embed/use-focused-editor-key-down";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { prewarmLocalFontCatalog } from "./local-fonts";

type ElectronDocumentCommands = NonNullable<
  Window["electron"]
>["documentCommands"];

const getDocumentCommandFromKeyEvent = (
  event: KeyboardEvent
): DesktopDocumentCommand | null => {
  if (
    (event.metaKey || event.ctrlKey) &&
    event.altKey &&
    event.shiftKey &&
    event.code === "KeyS"
  )
    return "export";
  if (!(event.metaKey || event.ctrlKey) || event.altKey) {
    return null;
  }

  const key = event.key.toLowerCase();

  if (key === "o" && !event.shiftKey) {
    return "open";
  }

  if (key === "n" && !event.shiftKey) {
    return "new";
  }

  if (key === "s" && event.shiftKey) {
    return "save-as";
  }

  if (key === "s") {
    return "save";
  }

  return null;
};

interface UseDocumentCommandTriggersProps {
  confirmQuittingDirtyDocument: () => Promise<boolean>;
  electronDocumentCommands: ElectronDocumentCommands | undefined;
  finishOpenedDocument: (openedDocument: unknown) => Promise<void>;
  handleActionError: (command: DesktopDocumentCommand, error: unknown) => void;
  isDocumentDirty: () => boolean;
  refreshRecentDocuments: () => Promise<void>;
  runDocumentCommandSafely: (command: DesktopDocumentCommand) => void;
}

export const useDocumentCommandTriggers = ({
  confirmQuittingDirtyDocument,
  electronDocumentCommands,
  finishOpenedDocument,
  handleActionError,
  isDocumentDirty,
  refreshRecentDocuments,
  runDocumentCommandSafely,
}: UseDocumentCommandTriggersProps) => {
  const openDropped = useEffectEvent(
    async (file: File, handle?: Promise<FileSystemHandle | null>) => {
      try {
        const target = await handle?.catch(() => null);
        await finishOpenedDocument({
          contents: await file.arrayBuffer(),
          fileName: file.name,
          fileHandle: target?.kind === "file" ? target : null,
        });
      } catch (error) {
        handleActionError("open", error);
      }
    }
  );
  useEffect(() => {
    const drag = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.some((file) => file.name.toLowerCase().endsWith(".design")))
        return;
      event.preventDefault();
      event.stopPropagation();
      if (files.some((file) => !file.name.toLowerCase().endsWith(".design"))) {
        handleDocumentError(
          "open",
          new Error("Drop .design documents separately from other artwork.")
        );
        return;
      }
      for (const [index, file] of files.entries())
        void openDropped(
          file,
          (
            event.dataTransfer?.items[index] as
              | (DataTransferItem & {
                  getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
                })
              | undefined
          )?.getAsFileSystemHandle?.()
        );
    };
    window.addEventListener("dragover", drag, true);
    window.addEventListener("drop", drop, true);
    return () => {
      window.removeEventListener("dragover", drag, true);
      window.removeEventListener("drop", drop, true);
    };
  }, []);
  const handleDocumentError = useEffectEvent(handleActionError);
  const handleRefreshRecentDocuments = useEffectEvent(refreshRecentDocuments);
  const handleIsDocumentDirty = useEffectEvent(isDocumentDirty);

  useElectronIpcEvent(electronDocumentCommands?.onCommand, (command) => {
    runDocumentCommandSafely(command);
  });

  useElectronIpcEvent(electronDocumentCommands?.onBeforeClose, (requestId) => {
    confirmQuittingDirtyDocument()
      .then((shouldClose) => {
        electronDocumentCommands?.respondBeforeClose(requestId, shouldClose);
      })
      .catch((error) => {
        console.error(error);
        electronDocumentCommands?.respondBeforeClose(requestId, false);
      });
  });

  useElectronIpcEvent(
    electronDocumentCommands?.onOpenDocument,
    (openedDocument) => {
      finishOpenedDocument(openedDocument).catch((error) => {
        handleActionError("open", error);
      });
    }
  );

  useElectronIpcEvent(
    electronDocumentCommands?.onRecentDocumentsChanged,
    () => {
      refreshRecentDocuments().catch((error) => {
        handleActionError("open", error);
      });
    }
  );

  useFocusedEditorKeyDown((event) => {
    if (
      electronDocumentCommands ||
      shouldIgnoreGlobalShortcutTarget(event.target)
    ) {
      return;
    }

    const command = getDocumentCommandFromKeyEvent(event);

    if (!command) {
      return;
    }

    event.preventDefault();
    runDocumentCommandSafely(command);
  });

  useEffect(() => {
    electronDocumentCommands?.markReady?.();
  }, [electronDocumentCommands]);

  useEffect(() => {
    prewarmLocalFontCatalog();
    handleRefreshRecentDocuments().catch((error) => {
      handleDocumentError("open", error);
    });
  }, []);

  useEffect(() => {
    if (window.electron?.versions) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!handleIsDocumentDirty()) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);
};
