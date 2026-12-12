import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { registerAgentSetupHandlers } from "./agent-setup/agent-setup-handlers.js";
import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
} from "./app-menu-types.js";
import { installApplicationMenu } from "./application-menu.js";
import { createMagnificAssetsProtocolHandler } from "./assets/magnific-assets-api.js";
import {
  AGENTS_CHANGED_CHANNEL,
  APP_MENU_STATE_CHANNEL,
  DESKTOP_UPDATE_GET_STATUS_CHANNEL,
  DESKTOP_UPDATE_RESTART_CHANNEL,
  DESKTOP_UPDATE_STATUS_CHANNEL,
  DOCUMENT_CLOSE_RESPONSE_CHANNEL,
  DOCUMENT_COMMAND_CHANNEL,
  EDITOR_COMMAND_CHANNEL,
  EXPORT_TARGETS_CHANGED_CHANNEL,
  RENDERER_READY_CHANNEL,
} from "./desktop-channels.js";
import { registerDocumentFileHandlers } from "./document-files.js";
import {
  createDocumentOpeningController,
  extractOpenDocumentPathsFromArgv,
} from "./document-opening.js";
import { registerExportTargetHandlers } from "./export-targets/export-targets-handlers.js";
import {
  getAutoUpdaterStatus,
  onAutoUpdaterStatus,
  onRequestQuitAndInstallUpdate,
  quitAndInstallUpdate,
  requestCheckForUpdates,
  requestQuitAndInstallUpdate,
  startAutoUpdater,
} from "./helpers/app-updater.js";
import {
  configurePrivilegedStaticAppScheme,
  serveStaticAt,
  setStaticAppRouteHandler,
} from "./helpers/serve-static-app.js";
import { registerLocalFontHandlers } from "./local-fonts.js";
import { createMainWindowController } from "./main-window-controller.js";
import { registerAgentExportHandler } from "./mcp/agent-export-files.js";
import { createAgentToolBridge } from "./mcp/agent-tool-bridge.js";
import {
  DEFAULT_MCP_PORT,
  mcpServerUrl,
  startMcpServer,
} from "./mcp/mcp-server.js";
import { extractOpenLinksFromArgv, OPEN_LINK_SCHEME } from "./open-links.js";
import { isDev } from "./utils/is-dev.js";

app.setName("PunchPress");
app.setPath(
  "userData",
  path.join(app.getPath("appData"), "build.punchpress.desktop")
);

configurePrivilegedStaticAppScheme();

const mainWindowController = createMainWindowController();

// oxlint-disable-next-line prefer-const -- forward-declared for handlers registered before controller init
let documentOpeningController: ReturnType<
  typeof createDocumentOpeningController
>;
let appMenuState: DesktopAppMenuState | null = null;

const sendDocumentCommand = (
  command:
    | "export"
    | "import-svg"
    | "new"
    | "open"
    | "open-folder"
    | "save"
    | "save-as"
    | "save-folder"
) => {
  mainWindowController.sendToRenderer(DOCUMENT_COMMAND_CHANNEL, command);
};

const sendEditorCommand = (command: DesktopEditorCommand) => {
  mainWindowController.sendToRenderer(EDITOR_COMMAND_CHANNEL, command);
};

const syncApplicationMenu = () => {
  return installApplicationMenu({
    appMenuState,
    checkForUpdates: () => {
      requestCheckForUpdates().catch((error) => console.error(error));
    },
    clearRecentDocumentsFromMenu: () => {
      return documentOpeningController.clearRecentDocumentsFromMenu();
    },
    openRecentDocumentFromMenu: (filePath) => {
      return documentOpeningController.openRecentDocumentFromMenu(filePath);
    },
    sendDocumentCommand,
    sendEditorCommand,
  });
};

documentOpeningController = createDocumentOpeningController({
  emitOpenedDocument: (openedDocument) => {
    mainWindowController.sendOpenedDocument(openedDocument);
  },
  emitRecentDocumentsChanged: () => {
    mainWindowController.sendRecentDocumentsChanged();
  },
  ensureMainWindow: () => {
    mainWindowController.ensureMainWindow();
  },
  focusMainWindow: () => {
    mainWindowController.focusMainWindow();
  },
  initialOpenDocumentPaths: extractOpenDocumentPathsFromArgv(process.argv),
  initialOpenLinks: extractOpenLinksFromArgv(process.argv),
  installApplicationMenu: syncApplicationMenu,
  isAppReady: () => app.isReady(),
  isRendererReady: () => mainWindowController.isRendererReady(),
  reportOpenError: (message) => {
    dialog.showErrorBox("Couldn't open link", message);
  },
});

const requestUpdateInstallation = () => {
  if (mainWindowController.requestUpdateInstallation()) {
    return;
  }

  quitAndInstallUpdate();
};

onRequestQuitAndInstallUpdate(requestUpdateInstallation);

const launch = async () => {
  await app.whenReady();
  await syncApplicationMenu();

  registerAgentExportHandler();
  const mcpPort = Number(process.env.PUNCHPRESS_MCP_PORT) || DEFAULT_MCP_PORT;
  const mcpServer = startMcpServer({
    bridge: createAgentToolBridge(() =>
      mainWindowController.isRendererReady()
        ? (mainWindowController.getMainWindow()?.webContents ?? null)
        : null
    ),
    onClientsChange: () => {
      mainWindowController.sendToRenderer(AGENTS_CHANGED_CHANNEL);
    },
    port: mcpPort,
    version: app.getVersion(),
  });
  registerAgentSetupHandlers({
    getUrl: () => mcpServerUrl(mcpPort),
    listClients: mcpServer.listClients,
  });

  ipcMain.on(
    DOCUMENT_CLOSE_RESPONSE_CHANNEL,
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

  ipcMain.on(APP_MENU_STATE_CHANNEL, (event, nextAppMenuState) => {
    if (mainWindowController.getMainWindow()?.webContents !== event.sender) {
      return;
    }

    appMenuState = nextAppMenuState as DesktopAppMenuState;
    syncApplicationMenu().catch((error) => {
      console.error(error);
    });
  });

  ipcMain.on(RENDERER_READY_CHANNEL, (event) => {
    if (!mainWindowController.handleRendererReady(event.sender)) {
      return;
    }

    documentOpeningController.flushPendingOpenedDocuments();
    mainWindowController.sendToRenderer(
      DESKTOP_UPDATE_STATUS_CHANNEL,
      getAutoUpdaterStatus()
    );
  });

  ipcMain.handle(DESKTOP_UPDATE_GET_STATUS_CHANNEL, () => {
    return getAutoUpdaterStatus();
  });

  ipcMain.handle(DESKTOP_UPDATE_RESTART_CHANNEL, () => {
    requestQuitAndInstallUpdate();
  });

  registerDocumentFileHandlers({
    onRecentDocumentsChanged: () => {
      syncApplicationMenu().catch((error) => {
        console.error(error);
      });
      documentOpeningController.notifyRecentDocumentsChanged();
    },
  });
  registerExportTargetHandlers({
    onExportTargetsChanged: () => {
      mainWindowController.sendToRenderer(EXPORT_TARGETS_CHANGED_CHANNEL);
    },
  });
  registerLocalFontHandlers();

  if (!isDev) {
    setStaticAppRouteHandler(
      createMagnificAssetsProtocolHandler(process.env.MAGNIFIC_API_KEY)
    );
    await serveStaticAt(path.join(app.getAppPath(), "dist"));
  }

  appMenuState = null;
  await syncApplicationMenu();
  mainWindowController.createMainWindow();
  onAutoUpdaterStatus((status) => {
    mainWindowController.sendToRenderer(DESKTOP_UPDATE_STATUS_CHANNEL, status);
  });
  startAutoUpdater();
  await documentOpeningController.flushPendingOpenDocumentPaths();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      appMenuState = null;
      syncApplicationMenu().catch((error) => {
        console.error(error);
      });
      mainWindowController.createMainWindow();
      return;
    }

    mainWindowController.focusMainWindow();
  });

  app.on("before-quit", (event) => {
    if (!mainWindowController.requestAppQuit()) {
      return;
    }

    event.preventDefault();
  });
};

// Packaged builds declare the scheme in electron-builder.yml; a dev run
// registers the Electron binary plus this app's entry so links reach it.
const registerOpenLinkScheme = () => {
  if (process.defaultApp && process.argv[1]) {
    app.setAsDefaultProtocolClient(OPEN_LINK_SCHEME, process.execPath, [
      path.resolve(process.argv[1]),
    ]);
    return;
  }

  app.setAsDefaultProtocolClient(OPEN_LINK_SCHEME);
};

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

if (app.requestSingleInstanceLock()) {
  registerOpenLinkScheme();

  app.on("second-instance", (_event, argv) => {
    const documentPaths = extractOpenDocumentPathsFromArgv(argv);
    if (documentPaths.length > 0) {
      documentOpeningController.enqueueOpenDocumentPaths(documentPaths);
    }

    for (const link of extractOpenLinksFromArgv(argv)) {
      documentOpeningController.enqueueOpenLink(link);
    }

    if (!app.isReady()) {
      return;
    }

    mainWindowController.ensureMainWindow();
    mainWindowController.focusMainWindow();
  });

  app.on("open-file", (event, filePath) => {
    event.preventDefault();
    documentOpeningController.enqueueOpenDocumentPath(filePath);
  });

  // macOS delivers punchpress:// links here; other platforms use argv.
  app.on("open-url", (event, link) => {
    event.preventDefault();
    documentOpeningController.enqueueOpenLink(link);
  });

  launch().catch((error) => {
    console.error(error);
    app.quit();
  });
} else {
  app.quit();
}
