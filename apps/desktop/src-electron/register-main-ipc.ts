import {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_INVOKE_CHANNELS,
  DESKTOP_SEND_CHANNELS,
  type DesktopAppMenuState,
} from "@punchpress/desktop-ipc";
import { app } from "electron";
import { registerDocumentFileHandlers } from "./document-files.js";
import type { createDocumentOpeningController } from "./document-opening.js";
import { registerExportTargetHandlers } from "./export-targets/export-targets-handlers.js";
import {
  getAutoUpdaterStatus,
  quitAndInstallUpdate,
  requestCheckForUpdates,
  requestQuitAndInstallUpdate,
} from "./helpers/app-updater.js";
import { registerLocalFontHandlers } from "./local-fonts.js";
import type { createMainWindowController } from "./main-window-controller.js";
import { registerAgentFileHandlers } from "./mcp/agent-files.js";
import { openDocumentAtPath } from "./recent-documents.js";
import { handleDesktopInvoke, onDesktopSend } from "./typed-ipc.js";

interface RegisterMainIpcHandlersOptions {
  documentOpeningController: ReturnType<typeof createDocumentOpeningController>;
  mainWindowController: ReturnType<typeof createMainWindowController>;
  setAppMenuState: (nextAppMenuState: DesktopAppMenuState | null) => void;
  syncApplicationMenu: () => Promise<void>;
}

export const registerMainIpcHandlers = ({
  documentOpeningController,
  mainWindowController,
  setAppMenuState,
  syncApplicationMenu,
}: RegisterMainIpcHandlersOptions) => {
  onDesktopSend(
    DESKTOP_SEND_CHANNELS.documentCloseResponse,
    (event, requestId, shouldClose) => {
      const closeAction = mainWindowController.handleCloseResponse(
        event,
        requestId,
        shouldClose
      );

      if (closeAction === "quit") {
        app.quit();
        return;
      }

      if (closeAction === "quit-and-install") {
        quitAndInstallUpdate();
      }
    }
  );

  onDesktopSend(
    DESKTOP_SEND_CHANNELS.appMenuUpdateState,
    (event, nextAppMenuState) => {
      if (mainWindowController.getMainWindow()?.webContents !== event.sender) {
        return;
      }

      setAppMenuState(nextAppMenuState);
      syncApplicationMenu().catch((error) => {
        console.error(error);
      });
    }
  );

  onDesktopSend(DESKTOP_SEND_CHANNELS.documentRendererReady, (event) => {
    if (!mainWindowController.handleRendererReady(event.sender)) {
      return;
    }

    documentOpeningController.flushPendingOpenedDocuments();
    mainWindowController.sendToRenderer(
      DESKTOP_EVENT_CHANNELS.updaterStatusChanged,
      getAutoUpdaterStatus()
    );
  });

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.updaterCheck,
    requestCheckForUpdates
  );

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.updaterGetStatus, () => {
    return getAutoUpdaterStatus();
  });

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.updaterRestartAndInstall, () => {
    requestQuitAndInstallUpdate();
  });

  const onRecentDocumentsChanged = () => {
    syncApplicationMenu().catch((error) => {
      console.error(error);
    });
    documentOpeningController.notifyRecentDocumentsChanged();
  };
  registerDocumentFileHandlers({ onRecentDocumentsChanged });
  registerAgentFileHandlers({
    onRecentDocumentsChanged,
    openDocument: openDocumentAtPath,
  });
  registerExportTargetHandlers({
    onExportTargetsChanged: () => {
      mainWindowController.sendToRenderer(
        DESKTOP_EVENT_CHANNELS.exportTargetsChanged
      );
    },
  });
  registerLocalFontHandlers();
};
