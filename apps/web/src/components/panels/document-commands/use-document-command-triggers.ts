import { shouldIgnoreGlobalShortcutTarget } from "@punchpress/engine";
import { useEffect, useEffectEvent } from "react";
import { useFocusedEditorKeyDown } from "@/embed/use-focused-editor-key-down";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import type { PunchOpenedDocumentFile } from "@/platform/web-document-files";
import type { DocumentCommand } from "./document-command-utils";
import { getDocumentCommandFromKeyEvent } from "./document-command-utils";

type ElectronDocumentCommands = NonNullable<
  Window["electron"]
>["documentCommands"];

interface UseDocumentCommandTriggersProps {
  confirmQuittingDirtyDocument: () => Promise<boolean>;
  electronDocumentCommands: ElectronDocumentCommands | undefined;
  finishOpenedDocument: (
    openedDocument: PunchOpenedDocumentFile | null
  ) => Promise<void>;
  handleActionError: (command: DocumentCommand, error: unknown) => void;
  isDocumentDirty: () => boolean;
  refreshRecentDocuments: () => Promise<void>;
  runDocumentCommandSafely: (command: DocumentCommand) => void;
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
  const handleDocumentCommand = useEffectEvent(runDocumentCommandSafely);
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
    handleDocumentCommand(command);
  });

  useEffect(() => {
    electronDocumentCommands?.markReady?.();
  }, [electronDocumentCommands]);

  useEffect(() => {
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
