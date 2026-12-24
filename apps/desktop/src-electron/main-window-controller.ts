import path from "node:path";
import {
  DESKTOP_EVENT_CHANNELS,
  type DesktopEventArgs,
  type DesktopEventChannel,
  type DesktopOpenedItem,
} from "@punchpress/desktop-ipc";
import { BrowserWindow, session, shell } from "electron";
import { isAllowedExternalUrl } from "./helpers/external-links.js";
import { sendDesktopEvent } from "./typed-ipc.js";
import { isDev } from "./utils/is-dev.js";

type CloseAction = "quit" | "quit-and-install" | "window";

const defaultWindowSize = {
  width: 1440,
  height: 960,
  minWidth: 1120,
  minHeight: 760,
};

const getRendererDevUrl = () => {
  return process.env.VITE_DEV_SERVER_URL ?? "http://127.0.0.1:5273";
};

export const createMainWindowController = () => {
  let mainWindow: BrowserWindow | null = null;
  let isMainWindowCloseApproved = false;
  let isMainWindowRendererReady = false;
  let showUpdatesWhenReady = false;
  let nextCloseRequestId = 0;
  let pendingCloseAction: CloseAction | null = null;
  let pendingCloseRequestId: number | null = null;

  const sendToRenderer = <Channel extends DesktopEventChannel>(
    channel: Channel,
    ...args: DesktopEventArgs<Channel>
  ) => {
    if (!mainWindow) {
      return;
    }

    sendDesktopEvent(mainWindow.webContents, channel, ...args);
  };

  const focusMainWindow = () => {
    if (!mainWindow) {
      return;
    }

    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }

    mainWindow.show();
    mainWindow.focus();
  };

  const requestRendererCloseApproval = (closeAction: CloseAction) => {
    if (!(mainWindow && isMainWindowRendererReady)) {
      return false;
    }

    if (pendingCloseRequestId !== null) {
      if (closeAction !== "window") {
        pendingCloseAction = closeAction;
      }

      return true;
    }

    nextCloseRequestId += 1;
    pendingCloseRequestId = nextCloseRequestId;
    pendingCloseAction = closeAction;
    sendDesktopEvent(
      mainWindow.webContents,
      DESKTOP_EVENT_CHANNELS.documentBeforeClose,
      nextCloseRequestId
    );
    return true;
  };

  const createMainWindow = () => {
    const sharedSession = session.fromPartition("persist:shared-session");

    const nextWindow = new BrowserWindow({
      show: false,
      width: defaultWindowSize.width,
      height: defaultWindowSize.height,
      minWidth: defaultWindowSize.minWidth,
      minHeight: defaultWindowSize.minHeight,
      title: "PunchPress",
      ...(process.platform === "darwin"
        ? { titleBarStyle: "hiddenInset" as const }
        : {}),
      frame: false,
      backgroundColor: "#121212",
      trafficLightPosition: {
        x: 17,
        y: 17,
      },
      webPreferences: {
        preload: path.join(import.meta.dirname, "../preload/preload.cjs"),
        backgroundThrottling: false,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        session: sharedSession,
      },
    });

    if (process.platform === "darwin") {
      nextWindow.setWindowButtonVisibility(true);
    }

    isMainWindowRendererReady = false;
    mainWindow = nextWindow;

    // WARNING: macOS ignores registerAccelerator: false, so without this a plain letter typed in a text field can run a menu item (2026-12).
    nextWindow.webContents.on("before-input-event", (_, input) => {
      nextWindow.webContents.setIgnoreMenuShortcuts(
        !input.control && !input.meta && !input.alt && input.key.length === 1
      );
    });
    nextWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (isAllowedExternalUrl(url)) {
        void shell.openExternal(url);
      }
      return { action: "deny" };
    });

    nextWindow.once("ready-to-show", () => {
      nextWindow.show();
    });

    nextWindow.webContents.on("did-start-navigation", (details) => {
      if (details.isMainFrame && !details.isSameDocument) {
        isMainWindowRendererReady = false;
      }
    });

    nextWindow.on("closed", () => {
      mainWindow = null;
      isMainWindowCloseApproved = false;
      isMainWindowRendererReady = false;
      pendingCloseRequestId = null;
    });

    nextWindow.on("close", (event) => {
      if (nextWindow !== mainWindow || isMainWindowCloseApproved) {
        isMainWindowCloseApproved = false;
        return;
      }

      if (isDev) {
        return;
      }

      if (pendingCloseRequestId !== null) {
        event.preventDefault();
        return;
      }

      event.preventDefault();
      if (!requestRendererCloseApproval("window")) {
        isMainWindowCloseApproved = true;
        nextWindow.close();
      }
    });

    if (isDev) {
      nextWindow.loadURL(getRendererDevUrl()).catch((error) => {
        console.error(error);
      });
      return nextWindow;
    }

    nextWindow.loadURL("app://static/index.html").catch((error) => {
      console.error(error);
    });
    return nextWindow;
  };

  const ensureMainWindow = () => {
    return mainWindow || createMainWindow();
  };

  const showUpdates = () => {
    ensureMainWindow();
    focusMainWindow();
    if (isMainWindowRendererReady) {
      sendToRenderer(DESKTOP_EVENT_CHANNELS.updaterShow);
    } else {
      showUpdatesWhenReady = true;
    }
  };

  const handleCloseResponse = (
    event: Electron.IpcMainEvent,
    requestId: number,
    shouldClose: boolean
  ): CloseAction | null => {
    if (
      mainWindow?.webContents !== event.sender ||
      requestId !== pendingCloseRequestId
    ) {
      return null;
    }

    const closeAction = pendingCloseAction;
    pendingCloseRequestId = null;
    pendingCloseAction = null;

    if (!(shouldClose && mainWindow)) {
      return null;
    }

    isMainWindowCloseApproved = true;
    if (closeAction === "quit" || closeAction === "quit-and-install") {
      return closeAction;
    }

    mainWindow.close();
    return closeAction;
  };

  const handleRendererReady = (sender: Electron.WebContents) => {
    if (mainWindow?.webContents !== sender) {
      return false;
    }

    isMainWindowRendererReady = true;
    if (showUpdatesWhenReady) {
      showUpdatesWhenReady = false;
      sendToRenderer(DESKTOP_EVENT_CHANNELS.updaterShow);
    }
    return true;
  };

  const sendOpenedDocument = (openedDocument: DesktopOpenedItem) => {
    sendToRenderer(DESKTOP_EVENT_CHANNELS.documentOpenFile, openedDocument);
  };

  const sendRecentDocumentsChanged = () => {
    sendToRenderer(DESKTOP_EVENT_CHANNELS.documentRecentDocumentsChanged);
  };

  const requestAppQuit = () => {
    if (!(mainWindow && !isMainWindowCloseApproved)) {
      return false;
    }

    if (requestRendererCloseApproval("quit")) {
      return true;
    }

    isMainWindowCloseApproved = true;
    return false;
  };

  const requestUpdateInstallation = () => {
    if (!(mainWindow && !isMainWindowCloseApproved)) {
      return false;
    }

    if (requestRendererCloseApproval("quit-and-install")) {
      return true;
    }

    isMainWindowCloseApproved = true;
    return false;
  };

  return {
    createMainWindow,
    ensureMainWindow,
    focusMainWindow,
    getMainWindow: () => mainWindow,
    handleCloseResponse,
    handleRendererReady,
    isRendererReady: () => isMainWindowRendererReady,
    requestAppQuit,
    requestUpdateInstallation,
    sendOpenedDocument,
    sendRecentDocumentsChanged,
    sendToRenderer,
    showUpdates,
  };
};
