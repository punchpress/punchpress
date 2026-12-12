import path from "node:path";
import {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_INVOKE_CHANNELS,
  DESKTOP_SEND_CHANNELS,
  type DesktopAppMenuState,
  type DesktopDocumentCommand,
  type DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import { app, BrowserWindow, dialog } from "electron";
import { registerAgentSetupHandlers } from "./agent-setup/agent-setup-handlers.js";
import { installApplicationMenu } from "./application-menu.js";
import { createMagnificAssetsProtocolHandler } from "./assets/magnific-assets-api.js";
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
import { handleDesktopInvoke, onDesktopSend } from "./typed-ipc.js";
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

const sendDocumentCommand = (command: DesktopDocumentCommand) => {
  mainWindowController.sendToRenderer(
    DESKTOP_EVENT_CHANNELS.documentCommand,
    command
  );
};

const sendEditorCommand = (command: DesktopEditorCommand) => {
  mainWindowController.sendToRenderer(
    DESKTOP_EVENT_CHANNELS.editorCommand,
    command
  );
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
      mainWindowController.sendToRenderer(DESKTOP_EVENT_CHANNELS.agentsChanged);
    },
    port: mcpPort,
    version: app.getVersion(),
  });
  registerAgentSetupHandlers({
    getUrl: () => mcpServerUrl(mcpPort),
    listClients: mcpServer.listClients,
  });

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

      appMenuState = nextAppMenuState;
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

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.updaterGetStatus, () => {
    return getAutoUpdaterStatus();
  });

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.updaterRestartAndInstall, () => {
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
      mainWindowController.sendToRenderer(
        DESKTOP_EVENT_CHANNELS.exportTargetsChanged
      );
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
    mainWindowController.sendToRenderer(
      DESKTOP_EVENT_CHANNELS.updaterStatusChanged,
      status
    );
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
