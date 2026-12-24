import { mock } from "bun:test";

export interface ElectronMockOverrides {
  BrowserWindow?: unknown;
  Menu?: unknown;
  app?: unknown;
  contextBridge?: unknown;
  dialog?: unknown;
  ipcMain?: unknown;
  ipcRenderer?: unknown;
  net?: unknown;
  protocol?: unknown;
  safeStorage?: unknown;
  session?: unknown;
  shell?: unknown;
}

const noop = () => undefined;

// WARNING: Keep one shared Electron mock. Bun module mocks are global, so separate ones make tests depend on file order (2026-12).
export const mockElectronModule = (overrides: ElectronMockOverrides = {}) => {
  const exports = {
    BrowserWindow: overrides.BrowserWindow ?? {
      getAllWindows: () => [],
      getFocusedWindow: () => null,
    },
    Menu: overrides.Menu ?? {
      buildFromTemplate: noop,
      setApplicationMenu: noop,
    },
    app: overrides.app ?? {
      addRecentDocument: noop,
      clearRecentDocuments: noop,
      getAppPath: () => "/tmp",
      getPath: () => "/tmp",
      getVersion: () => "0.0.0-test",
      isPackaged: false,
      isReady: () => true,
      on: noop,
      quit: noop,
      requestSingleInstanceLock: () => true,
      setAsDefaultProtocolClient: () => true,
      setName: noop,
      setPath: noop,
      whenReady: async () => undefined,
    },
    contextBridge: overrides.contextBridge ?? {
      exposeInMainWorld: noop,
    },
    dialog: overrides.dialog ?? {
      showErrorBox: noop,
      showMessageBox: async () => ({ response: 0 }),
      showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
      showSaveDialog: async () => ({ canceled: true, filePath: undefined }),
    },
    ipcMain: overrides.ipcMain ?? {
      handle: noop,
      on: noop,
    },
    ipcRenderer: overrides.ipcRenderer ?? {
      invoke: async () => undefined,
      on: noop,
      send: noop,
    },
    net: overrides.net ?? {},
    safeStorage: overrides.safeStorage ?? {
      isEncryptionAvailable: () => false,
    },
    protocol: overrides.protocol ?? {
      handle: noop,
      registerSchemesAsPrivileged: noop,
    },
    session: overrides.session ?? {
      fromPartition: () => ({}),
    },
    shell: overrides.shell ?? {
      openExternal: async () => undefined,
    },
  };

  void mock.module("electron", () => ({
    ...exports,
    default: exports,
  }));
};

mockElectronModule();
