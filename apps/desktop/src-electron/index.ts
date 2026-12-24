import path from "node:path";
import {
  DESKTOP_EVENT_CHANNELS,
  type DesktopAppMenuState,
  type DesktopDocumentCommand,
  type DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import { app, BrowserWindow, dialog } from "electron";
import { registerAgentSetupHandlers } from "./agent-setup/agent-setup-handlers.js";
import { installApplicationMenu } from "./application-menu.js";
import { createMagnificAssetsProtocolHandler } from "./assets/magnific-assets-api.js";
import {
  createDocumentOpeningController,
  extractOpenDocumentPathsFromArgv,
} from "./document-opening.js";
import {
  onAutoUpdaterStatus,
  onRequestQuitAndInstallUpdate,
  quitAndInstallUpdate,
  requestCheckForUpdates,
  startAutoUpdater,
} from "./helpers/app-updater.js";
import {
  configurePrivilegedStaticAppScheme,
  serveStaticAt,
  setStaticAppRouteHandler,
} from "./helpers/serve-static-app.js";
import { registerImageTools } from "./image-tools/image-tools.js";
import { createMainWindowController } from "./main-window-controller.js";
import { registerAgentExportHandler } from "./mcp/agent-export-files.js";
import { createAgentToolBridge } from "./mcp/agent-tool-bridge.js";
import {
  DEFAULT_MCP_PORT,
  mcpServerUrl,
  startMcpServer,
} from "./mcp/mcp-server.js";
import { extractOpenLinksFromArgv, OPEN_LINK_SCHEME } from "./open-links.js";
import { registerMainIpcHandlers } from "./register-main-ipc.js";
import { isDev } from "./utils/is-dev.js";

app.setName("PunchPress");
app.setPath(
  "userData",
  path.join(app.getPath("appData"), "build.punchpress.desktop")
);

configurePrivilegedStaticAppScheme();

const mainWindowController = createMainWindowController();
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

const documentOpeningController = createDocumentOpeningController({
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
  installApplicationMenu: () => syncApplicationMenu(),
  isAppReady: () => app.isReady(),
  isRendererReady: () => mainWindowController.isRendererReady(),
  reportOpenError: (message) => {
    dialog.showErrorBox("Couldn't open link", message);
  },
});

const syncApplicationMenu = () => {
  return installApplicationMenu({
    appMenuState,
    checkForUpdates: () => {
      mainWindowController.showUpdates();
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
  registerImageTools();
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

  registerMainIpcHandlers({
    documentOpeningController,
    mainWindowController,
    setAppMenuState: (nextAppMenuState) => {
      appMenuState = nextAppMenuState;
    },
    syncApplicationMenu,
  });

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
