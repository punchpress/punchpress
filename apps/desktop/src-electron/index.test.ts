import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { mockElectronModule } from "./test-electron-mock";

const APP_MENU_STATE_CHANNEL = "app-menu:update-state";
const DOCUMENT_BEFORE_CLOSE_CHANNEL = "document:before-close";
const DOCUMENT_CLOSE_RESPONSE_CHANNEL = "document:close-response";
const DOCUMENT_RECENT_DOCUMENTS_CHANGED_CHANNEL =
  "document:recent-documents-changed";
const EDITOR_COMMAND_CHANNEL = "editor:command";
const RENDERER_READY_CHANNEL = "document:renderer-ready";

interface TestMenuItem {
  accelerator?: string;
  checked?: boolean;
  click?: () => void;
  enabled?: boolean;
  label?: string;
  submenu?: TestMenuItem[];
  type?: string;
}

const appHandlers = new Map<string, (...args: unknown[]) => void>();
const ipcInvokeHandlers = new Map<string, (...args: unknown[]) => unknown>();
const ipcHandlers = new Map<string, (...args: unknown[]) => void>();
const createdWindows: FakeBrowserWindow[] = [];

let appReady = true;
let isDev = false;
let requestSingleInstanceLock = true;
let resolveWhenReady: (() => void) | null = null;
let whenReadyPromise: Promise<void>;

const flushTasks = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

class FakeBrowserWindow {
  static getAllWindows() {
    return [...createdWindows];
  }

  close = mock(() => undefined);
  focus = mock(() => undefined);
  isMinimized = mock(() => false);
  loadURL = mock(async () => undefined);
  options: Record<string, unknown>;
  restore = mock(() => undefined);
  setWindowButtonVisibility = mock((_visible: boolean) => undefined);
  show = mock(() => undefined);
  webContents = {
    on: mock(
      (_event: string, _handler: (...args: unknown[]) => void) => undefined
    ),
    send: mock((_channel: string, _payload?: unknown) => undefined),
    setWindowOpenHandler: mock(
      (_handler: (details: { url: string }) => { action: string }) => undefined
    ),
  };
  private readonly eventHandlers = new Map<
    string,
    ((...args: unknown[]) => void)[]
  >();
  private readonly onceHandlers = new Map<
    string,
    ((...args: unknown[]) => void)[]
  >();

  constructor(options: Record<string, unknown>) {
    this.options = options;
    createdWindows.push(this);
  }

  on(event: string, handler: (...args: unknown[]) => void) {
    const handlers = this.eventHandlers.get(event) ?? [];

    handlers.push(handler);
    this.eventHandlers.set(event, handlers);
  }

  once(event: string, handler: (...args: unknown[]) => void) {
    const handlers = this.onceHandlers.get(event) ?? [];

    handlers.push(handler);
    this.onceHandlers.set(event, handlers);
  }

  emit(event: string, ...args: unknown[]) {
    const onceHandlers = this.onceHandlers.get(event) ?? [];
    const handlers = this.eventHandlers.get(event) ?? [];

    this.onceHandlers.delete(event);

    for (const handler of [...onceHandlers, ...handlers]) {
      handler(...args);
    }
  }
}

const appQuitMock = mock(() => undefined);
const appSetNameMock = mock((_name: string) => undefined);
const appSetPathMock = mock((_name: string, _value: string) => undefined);
const buildFromTemplateMock = mock((template: TestMenuItem[]) => ({
  template,
}));
const configurePrivilegedStaticAppSchemeMock = mock(() => undefined);
const fromPartitionMock = mock((_partition: string) => ({ id: "shared" }));
const getAppPathMock = mock(() => "/Applications/PunchPress.app");
const getPathMock = mock((key: string) => {
  if (key === "appData") {
    return "/Users/test/Library/Application Support";
  }

  return "/tmp";
});
const getRecentDocumentsMock = mock(async () => [
  {
    fileName: "alpha.svg",
    filePath: "/tmp/alpha.svg",
    lastOpenedAt: "2026-03-13T12:00:00.000Z",
  },
]);
const ipcOnMock = mock(
  (channel: string, handler: (...args: unknown[]) => void) => {
    ipcHandlers.set(channel, handler);
  }
);
const ipcHandleMock = mock(
  (channel: string, handler: (...args: unknown[]) => unknown) => {
    ipcInvokeHandlers.set(channel, handler);
  }
);
const openDocumentAtPathMock = mock(async (filePath: string) => ({
  contents: `contents:${filePath}`,
  fileHandle: filePath,
  fileName: filePath.split("/").at(-1) || "opened.svg",
}));
const openRecentDocumentMock = mock(async (filePath: string) => ({
  contents: `recent:${filePath}`,
  fileHandle: filePath,
  fileName: filePath.split("/").at(-1) || "opened.svg",
}));
const registerDocumentFileHandlersMock = mock(
  (_options?: { onRecentDocumentsChanged?: () => void }) => undefined
);
const registerLocalFontHandlersMock = mock(() => undefined);
const requestSingleInstanceLockMock = mock(() => requestSingleInstanceLock);
const serveStaticAtMock = mock(async (_path: string) => undefined);
const setStaticAppRouteHandlerMock = mock(
  (_routeHandler: unknown) => undefined
);
const setApplicationMenuMock = mock((_menu: unknown) => undefined);
const shellOpenExternalMock = mock((_url: string) => undefined);
const getAutoUpdaterStatusMock = mock(() => ({ phase: "idle" }));
const onAutoUpdaterStatusMock = mock(
  (_listener: (status: unknown) => void) => () => undefined
);
let requestQuitAndInstallHandler: (() => void) | null = null;
const onRequestQuitAndInstallUpdateMock = mock(
  (handler: (() => void) | null) => {
    requestQuitAndInstallHandler = handler;
  }
);
const quitAndInstallUpdateMock = mock(() => undefined);
const requestQuitAndInstallUpdateMock = mock(() => {
  requestQuitAndInstallHandler?.();
});
const requestCheckForUpdatesMock = mock(async () => undefined);
const startAutoUpdaterMock = mock(() => undefined);
const whenReadyMock = mock(() => whenReadyPromise);
const setAsDefaultProtocolClientMock = mock(() => true);

const registerMocks = () => {
  mockElectronModule({
    app: {
      getAppPath: getAppPathMock,
      getPath: getPathMock,
      getVersion: () => "0.0.0-test",
      isReady: () => appReady,
      on: (event: string, handler: (...args: unknown[]) => void) => {
        appHandlers.set(event, handler);
      },
      quit: appQuitMock,
      requestSingleInstanceLock: requestSingleInstanceLockMock,
      setAsDefaultProtocolClient: setAsDefaultProtocolClientMock,
      setName: appSetNameMock,
      setPath: appSetPathMock,
      whenReady: whenReadyMock,
    },
    BrowserWindow: FakeBrowserWindow,
    dialog: {
      showErrorBox: mock(() => undefined),
    },
    ipcMain: {
      handle: ipcHandleMock,
      on: ipcOnMock,
    },
    Menu: {
      buildFromTemplate: buildFromTemplateMock,
      setApplicationMenu: setApplicationMenuMock,
    },
    session: {
      fromPartition: fromPartitionMock,
    },
    shell: {
      openExternal: shellOpenExternalMock,
    },
  });

  void mock.module("./document-files.js", () => ({
    registerDocumentFileHandlers: registerDocumentFileHandlersMock,
  }));

  void mock.module("./helpers/app-updater.js", () => ({
    getAutoUpdaterStatus: getAutoUpdaterStatusMock,
    onRequestQuitAndInstallUpdate: onRequestQuitAndInstallUpdateMock,
    onAutoUpdaterStatus: onAutoUpdaterStatusMock,
    quitAndInstallUpdate: quitAndInstallUpdateMock,
    requestQuitAndInstallUpdate: requestQuitAndInstallUpdateMock,
    requestCheckForUpdates: requestCheckForUpdatesMock,
    startAutoUpdater: startAutoUpdaterMock,
  }));

  void mock.module("./helpers/serve-static-app.js", () => ({
    configurePrivilegedStaticAppScheme: configurePrivilegedStaticAppSchemeMock,
    serveStaticAt: serveStaticAtMock,
    setStaticAppRouteHandler: setStaticAppRouteHandlerMock,
  }));

  void mock.module("./local-fonts.js", () => ({
    registerLocalFontHandlers: registerLocalFontHandlersMock,
  }));

  void mock.module("./recent-documents.js", () => ({
    clearRecentDocuments: mock(async () => undefined),
    getRecentDocuments: getRecentDocumentsMock,
    readRecentPreview: async () => null,
    openDocumentAtPath: openDocumentAtPathMock,
    openRecentDocument: openRecentDocumentMock,
    readDocumentAtPath: openDocumentAtPathMock,
    rememberRecentDocument: mock(async () => undefined),
  }));

  void mock.module("./utils/is-dev.js", () => ({
    isDev,
  }));
};

const createWhenReadyPromise = () => {
  whenReadyPromise = new Promise((resolve) => {
    resolveWhenReady = () => {
      appReady = true;
      resolve();
    };
  });
};

const importDesktopIndex = () => {
  return import(`./index.ts?test=${crypto.randomUUID()}`);
};

describe("desktop index bootstrap", () => {
  const originalArgv = [...process.argv];

  beforeEach(() => {
    registerMocks();
    appHandlers.clear();
    ipcHandlers.clear();
    ipcInvokeHandlers.clear();
    createdWindows.splice(0);
    appReady = true;
    isDev = false;
    requestSingleInstanceLock = true;
    createWhenReadyPromise();
    resolveWhenReady?.();

    process.argv = [...originalArgv];

    appQuitMock.mockClear();
    appSetNameMock.mockClear();
    appSetPathMock.mockClear();
    buildFromTemplateMock.mockClear();
    configurePrivilegedStaticAppSchemeMock.mockClear();
    fromPartitionMock.mockClear();
    getAppPathMock.mockClear();
    getPathMock.mockClear();
    getRecentDocumentsMock.mockClear();
    getAutoUpdaterStatusMock.mockClear();
    ipcOnMock.mockClear();
    ipcHandleMock.mockClear();
    onRequestQuitAndInstallUpdateMock.mockClear();
    onAutoUpdaterStatusMock.mockClear();
    openDocumentAtPathMock.mockClear();
    openRecentDocumentMock.mockClear();
    quitAndInstallUpdateMock.mockClear();
    requestQuitAndInstallHandler = null;
    requestQuitAndInstallUpdateMock.mockClear();
    requestCheckForUpdatesMock.mockClear();
    registerDocumentFileHandlersMock.mockClear();
    registerLocalFontHandlersMock.mockClear();
    requestSingleInstanceLockMock.mockClear();
    serveStaticAtMock.mockClear();
    setStaticAppRouteHandlerMock.mockClear();
    setApplicationMenuMock.mockClear();
    shellOpenExternalMock.mockClear();
    startAutoUpdaterMock.mockClear();
    whenReadyMock.mockClear();
  });

  afterEach(() => {
    process.argv = [...originalArgv];
  });

  test("queues open-file events before the app is ready and flushes them after the renderer is ready", async () => {
    appReady = false;
    createWhenReadyPromise();

    await importDesktopIndex();

    const openFileHandler = appHandlers.get("open-file");
    const openFileEvent = {
      preventDefault: mock(() => undefined),
    };

    openFileHandler?.(openFileEvent, "/tmp/queued.svg");
    openFileHandler?.(openFileEvent, "/tmp/queued.svg");
    openFileHandler?.(openFileEvent, "/tmp/ignored.txt");

    expect(openFileEvent.preventDefault).toHaveBeenCalledTimes(3);
    expect(openDocumentAtPathMock).not.toHaveBeenCalled();

    resolveWhenReady?.();
    await whenReadyPromise;
    await flushTasks();

    expect(openDocumentAtPathMock).toHaveBeenCalledTimes(1);
    expect(openDocumentAtPathMock).toHaveBeenCalledWith("/tmp/queued.svg");

    const mainWindow = createdWindows[0];

    expect(mainWindow).toBeDefined();

    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: mainWindow.webContents,
    });
  });

  test("registers punchpress:// links and listens for them", async () => {
    await importDesktopIndex();

    expect(setAsDefaultProtocolClientMock).toHaveBeenCalled();
    expect(setAsDefaultProtocolClientMock.mock.calls.at(-1)?.[0]).toBe(
      "punchpress"
    );
    expect(appHandlers.has("open-url")).toBe(true);
  });

  test("rebuilds the menu and notifies the renderer when recent documents change", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: mainWindow.webContents,
    });

    const [{ onRecentDocumentsChanged }] =
      registerDocumentFileHandlersMock.mock.calls[0] ?? [];

    if (!onRecentDocumentsChanged) {
      throw new Error("Expected recent document callback to be registered.");
    }

    const initialMenuBuildCount = buildFromTemplateMock.mock.calls.length;
    onRecentDocumentsChanged();
    await flushTasks();

    expect(buildFromTemplateMock.mock.calls.length).toBeGreaterThan(
      initialMenuBuildCount
    );
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      DOCUMENT_RECENT_DOCUMENTS_CHANGED_CHANNEL
    );
  });

  test("routes Check for Updates from the PunchPress menu", async () => {
    await importDesktopIndex();
    await flushTasks();

    const template = buildFromTemplateMock.mock.calls.at(-1)?.[0] as {
      label?: string;
      submenu?: { click?: () => void; label?: string }[];
    }[];
    const checkItem = template
      .find((item) => item.label === "PunchPress")
      ?.submenu?.find((item) => item.label === "Check for Updates...");

    expect(checkItem).toBeDefined();
    checkItem?.click?.();
    expect(createdWindows[0].webContents.send).not.toHaveBeenCalledWith(
      "updater:show"
    );
    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: createdWindows[0].webContents,
    });
    expect(createdWindows[0].webContents.send).toHaveBeenCalledWith(
      "updater:show"
    );
    expect(requestCheckForUpdatesMock).toHaveBeenCalledTimes(1);
    await ipcInvokeHandlers.get("updater:check")?.();
    expect(requestCheckForUpdatesMock).toHaveBeenCalledTimes(2);
  });

  test("routes Cmd/Ctrl+A only to the focus-aware Select All command", async () => {
    await importDesktopIndex();
    await flushTasks();

    const template = buildFromTemplateMock.mock.calls.at(-1)?.[0];
    const shortcuts = template
      .flatMap((menu) => menu.submenu ?? [])
      .filter((item) => item.accelerator === "CmdOrCtrl+A");

    expect(shortcuts).toHaveLength(1);
    shortcuts[0].click?.();
    expect(createdWindows[0].webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      { action: "select-all", type: "edit" }
    );
  });

  test("labels the selection-sensitive export command generically", async () => {
    await importDesktopIndex();
    await flushTasks();

    const template = buildFromTemplateMock.mock.calls.at(-1)?.[0];
    const exportItem = template
      .find((item) => item.label === "File")
      ?.submenu?.find((item) => item.label?.startsWith("Export"));

    expect(exportItem).toMatchObject({
      accelerator: "CmdOrCtrl+Alt+Shift+S",
      label: "Export...",
    });
  });

  test("routes the active document's zoom, layer and panel commands", async () => {
    await importDesktopIndex();
    await flushTasks();
    const window = createdWindows[0];
    const menu = (name: string) =>
      buildFromTemplateMock.mock.calls
        .at(-1)?.[0]
        .find((item) => item.label === name)?.submenu;
    expect(menu("File")?.find((item) => item.label === "Save")?.enabled).toBe(
      false
    );
    ipcHandlers.get(APP_MENU_STATE_CHANNEL)?.(
      { sender: window.webContents },
      {
        workspace: {
          tabs: [],
          tools: [],
          targets: [],
          navigator: true,
        },
        editor: {
          actions: { selection: { enabled: true }, group: { enabled: false } },
        },
      }
    );
    await flushTasks();
    const zoom = menu("View")?.find((item) => item.label === "Zoom")?.submenu;
    const fit = zoom?.find((item) => item.accelerator === "Shift+2");
    expect(fit?.enabled).toBe(true);
    fit?.click?.();
    expect(window.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      { type: "action", action: "selection" }
    );
    expect(
      menu("Layer")?.find((item) => item.label === "Group Layers")?.enabled
    ).toBe(false);
    const navigator = menu("Window")?.find(
      (item) => item.label === "Navigator"
    );
    expect(navigator?.checked).toBe(true);
    navigator?.click?.();
    expect(window.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      { type: "panel", action: "navigator" }
    );
  });

  test("rebuilds the native object menu from renderer state and routes editor commands back", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    ipcHandlers.get(APP_MENU_STATE_CHANNEL)?.(
      {
        sender: mainWindow.webContents,
      },
      {
        editor: {
          canDelete: true,
          canFlip: true,
          canJoinCurves: false,
          compoundOperation: {
            enabled: true,
            isMixed: false,
            value: "unite",
          },
          canMakeCompoundPath: true,
          canMergeCurves: false,
          canReleaseCompoundPath: false,
          canSeparateCurves: false,
          clippingAction: null,
          selectedNodeType: "vector",
          selectionKind: "single",
          snappingEnabled: false,
          vectorStyle: {
            fillRule: {
              enabled: true,
              isMixed: false,
              value: "evenodd",
            },
            strokeLineCap: {
              enabled: true,
              isMixed: false,
              value: "round",
            },
            strokeLineJoin: {
              enabled: true,
              isMixed: true,
              value: null,
            },
          },
        },
      }
    );
    await flushTasks();

    const template = buildFromTemplateMock.mock.calls.at(-1)?.[0] as {
      label?: string;
      submenu?: {
        checked?: boolean;
        click?: () => void;
        enabled?: boolean;
        label?: string;
        type?: string;
        submenu?: {
          checked?: boolean;
          click?: () => void;
          enabled?: boolean;
          label?: string;
        }[];
      }[];
    }[];
    const objectMenu = template.find((item) => item.label === "Object");
    const objectMenuLabels = objectMenu?.submenu?.map((item) => {
      return item.type === "separator" ? "---" : item.label;
    });
    const makeCompoundPathItem = objectMenu?.submenu?.find(
      (item) => item.label === "Make Compound Path"
    );
    const releaseCompoundPathItem = objectMenu?.submenu?.find(
      (item) => item.label === "Release Compound Path"
    );
    const compoundOperationMenu = objectMenu?.submenu?.find(
      (item) => item.label === "Compound Operation"
    );
    const subtractCompoundItem = compoundOperationMenu?.submenu?.find(
      (item) => {
        return item.label === "Subtract";
      }
    );
    const deleteItem = template
      .find((menu) => menu.label === "Layer")
      ?.submenu?.find((item) => item.label === "Delete Layers");
    const fillRuleMenu = objectMenu?.submenu?.find(
      (item) => item.label === "Fill Rule"
    );
    const evenOddItem = fillRuleMenu?.submenu?.find((item) => {
      return item.label === "Use Even-Odd Fill Rule";
    });
    const nonZeroItem = fillRuleMenu?.submenu?.find((item) => {
      return item.label === "Use Non-Zero Winding Fill Rule";
    });

    expect(objectMenuLabels).toEqual([
      "Flip Horizontal",
      "Flip Vertical",
      "---",
      "Convert Shape to Path",
      "---",
      "Merge Curves",
      "Separate Curves",
      "Join Curves",
      "---",
      "Make Compound Path",
      "Release Compound Path",
      "Compound Operation",
      "---",
      "Fill Rule",
      "Stroke Cap",
      "Stroke Join",
    ]);
    expect(makeCompoundPathItem?.enabled).toBe(true);
    expect(releaseCompoundPathItem?.enabled).toBe(false);
    expect(compoundOperationMenu?.enabled).toBe(true);
    expect(subtractCompoundItem?.checked).toBe(false);
    expect(deleteItem?.enabled).toBe(true);
    expect(fillRuleMenu?.enabled).toBe(true);
    expect(evenOddItem?.checked).toBe(true);
    expect(nonZeroItem?.checked).toBe(false);

    const flipHorizontalItem = objectMenu?.submenu?.find(
      (item) => item.label === "Flip Horizontal"
    );
    const snapItem = template
      .find((item) => item.label === "View")
      ?.submenu?.find((item) => item.label === "Snap");

    expect(flipHorizontalItem?.enabled).toBe(true);
    expect(snapItem?.checked).toBe(false);

    makeCompoundPathItem?.click?.();
    subtractCompoundItem?.click?.();
    nonZeroItem?.click?.();
    flipHorizontalItem?.click?.();
    snapItem?.click?.();

    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      { action: "flip-horizontal", type: "selection" }
    );
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      { action: "toggle-snapping", type: "view" }
    );

    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      {
        action: "make-compound-path",
        type: "selection",
      }
    );
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      {
        type: "vector-compound-operation",
        value: "subtract",
      }
    );
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      EDITOR_COMMAND_CHANNEL,
      {
        propertyId: "fillRule",
        type: "selection-property",
        value: "nonzero",
      }
    );
  });

  test("requests renderer close approval and only closes on a matching response", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: mainWindow.webContents,
    });

    const closeEvent = {
      preventDefault: mock(() => undefined),
    };

    mainWindow.emit("close", closeEvent);

    expect(closeEvent.preventDefault).toHaveBeenCalled();
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      DOCUMENT_BEFORE_CLOSE_CHANNEL,
      1
    );

    const respondToClose = ipcHandlers.get(DOCUMENT_CLOSE_RESPONSE_CHANNEL);

    respondToClose?.(
      {
        sender: {},
      },
      1,
      true
    );
    respondToClose?.(
      {
        sender: mainWindow.webContents,
      },
      999,
      true
    );

    expect(mainWindow.close).not.toHaveBeenCalled();

    respondToClose?.(
      {
        sender: mainWindow.webContents,
      },
      1,
      true
    );

    expect(mainWindow.close).toHaveBeenCalledTimes(1);
  });

  test("prevents app quit until the renderer approves and then resumes quitting", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: mainWindow.webContents,
    });

    const beforeQuitEvent = {
      preventDefault: mock(() => undefined),
    };

    appHandlers.get("before-quit")?.(beforeQuitEvent);

    expect(beforeQuitEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      DOCUMENT_BEFORE_CLOSE_CHANNEL,
      1
    );
    expect(appQuitMock).not.toHaveBeenCalled();

    ipcHandlers.get(DOCUMENT_CLOSE_RESPONSE_CHANNEL)?.(
      {
        sender: mainWindow.webContents,
      },
      1,
      true
    );

    expect(appQuitMock).toHaveBeenCalledTimes(1);
    expect(mainWindow.close).not.toHaveBeenCalled();
  });

  test("waits for renderer approval before installing a downloaded update", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    ipcHandlers.get(RENDERER_READY_CHANNEL)?.({
      sender: mainWindow.webContents,
    });

    const restartUpdater = ipcInvokeHandlers.get("updater:restart-and-install");

    restartUpdater?.();

    expect(mainWindow.webContents.send).toHaveBeenCalledWith(
      DOCUMENT_BEFORE_CLOSE_CHANNEL,
      1
    );
    expect(quitAndInstallUpdateMock).not.toHaveBeenCalled();

    ipcHandlers.get(DOCUMENT_CLOSE_RESPONSE_CHANNEL)?.(
      {
        sender: mainWindow.webContents,
      },
      1,
      true
    );

    expect(quitAndInstallUpdateMock).toHaveBeenCalledTimes(1);
    expect(appQuitMock).not.toHaveBeenCalled();
  });

  test("shows native window buttons for the frameless desktop shell on macOS", async () => {
    await importDesktopIndex();
    await flushTasks();

    const mainWindow = createdWindows[0];

    expect(mainWindow).toBeDefined();

    const isMac = process.platform === "darwin";

    expect(mainWindow.options.titleBarStyle).toBe(
      isMac ? "hiddenInset" : undefined
    );
    expect(mainWindow.setWindowButtonVisibility.mock.calls).toEqual(
      isMac ? [[true]] : []
    );
  });
});
