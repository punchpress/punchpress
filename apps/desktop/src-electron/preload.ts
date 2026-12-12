import { contextBridge, ipcRenderer } from "electron";
import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
} from "./app-menu-types.js";
import { APP_MENU_STATE_CHANNEL } from "./desktop-channels.js";

contextBridge.exposeInMainWorld("electron", {
  agents: {
    add: (agentId: string) => ipcRenderer.invoke("agents:add", agentId),
    getStatus: () => ipcRenderer.invoke("agents:get-status"),
    onChange: (callback: () => void) => {
      const listener = () => callback();

      ipcRenderer.on("agents:changed", listener);

      return () => {
        ipcRenderer.removeListener("agents:changed", listener);
      };
    },
    remove: (agentId: string) => ipcRenderer.invoke("agents:remove", agentId),
  },
  agentTools: {
    onRequest: (callback) => {
      const listener = (_event, requestId, request) =>
        callback(requestId, request);

      ipcRenderer.on("agent:tool-call", listener);

      return () => {
        ipcRenderer.removeListener("agent:tool-call", listener);
      };
    },
    writeExport: (payload) => ipcRenderer.invoke("agent:write-export", payload),
    reply: (requestId, reply) => {
      ipcRenderer.send("agent:tool-result", requestId, reply);
    },
  },
  appMenu: {
    updateState: (state: DesktopAppMenuState) => {
      ipcRenderer.send(APP_MENU_STATE_CHANNEL, state);
    },
  },
  assets: {
    isSearchAvailable: Boolean(process.env.MAGNIFIC_API_KEY),
  },
  documentCommands: {
    markReady: () => {
      ipcRenderer.send("document:renderer-ready");
    },
    onCommand: (callback) => {
      const listener = (_event, command) => callback(command);

      ipcRenderer.on("document:command", listener);

      return () => {
        ipcRenderer.removeListener("document:command", listener);
      };
    },
    onOpenDocument: (callback) => {
      const listener = (_event, openedDocument) => callback(openedDocument);

      ipcRenderer.on("document:open-file", listener);

      return () => {
        ipcRenderer.removeListener("document:open-file", listener);
      };
    },
    onRecentDocumentsChanged: (callback) => {
      const listener = () => callback();

      ipcRenderer.on("document:recent-documents-changed", listener);

      return () => {
        ipcRenderer.removeListener(
          "document:recent-documents-changed",
          listener
        );
      };
    },
    onBeforeClose: (callback) => {
      const listener = (_event, requestId) => callback(requestId);

      ipcRenderer.on("document:before-close", listener);

      return () => {
        ipcRenderer.removeListener("document:before-close", listener);
      };
    },
    respondBeforeClose: (requestId, shouldClose) => {
      ipcRenderer.send("document:close-response", requestId, shouldClose);
    },
  },
  editorCommands: {
    onCommand: (callback: (command: DesktopEditorCommand) => void) => {
      const listener = (_event, command: DesktopEditorCommand) =>
        callback(command);

      ipcRenderer.on("editor:command", listener);

      return () => {
        ipcRenderer.removeListener("editor:command", listener);
      };
    },
  },
  exportTargets: {
    delete: (targetId: string) =>
      ipcRenderer.invoke("export-targets:delete", targetId),
    list: () => ipcRenderer.invoke("export-targets:list"),
    onChange: (callback: () => void) => {
      const listener = () => callback();

      ipcRenderer.on("export-targets:changed", listener);

      return () => {
        ipcRenderer.removeListener("export-targets:changed", listener);
      };
    },
    openUrl: (url: string) =>
      ipcRenderer.invoke("export-targets:open-url", url),
    run: (payload) => ipcRenderer.invoke("export-targets:run", payload),
    save: (target) => ipcRenderer.invoke("export-targets:save", target),
  },
  updaterCommands: {
    getStatus: () => ipcRenderer.invoke("updater:get-status"),
    onStatusChange: (callback) => {
      const listener = (_event, status) => callback(status);

      ipcRenderer.on("updater:status-changed", listener);

      return () => {
        ipcRenderer.removeListener("updater:status-changed", listener);
      };
    },
    restartToUpdate: () => ipcRenderer.invoke("updater:restart-and-install"),
  },
  documentFiles: {
    openDocument: () => ipcRenderer.invoke("document:open"),
    openFolder: () => ipcRenderer.invoke("document:open-folder"),
    openSvg: () => ipcRenderer.invoke("document:open-svg"),
    openRecentDocument: (filePath) =>
      ipcRenderer.invoke("document:open-recent", filePath),
    saveDocument: (payload) => ipcRenderer.invoke("document:save", payload),
    saveFolder: (payload) =>
      ipcRenderer.invoke("document:save-folder", payload),
    chooseSavePath: (payload) =>
      ipcRenderer.invoke("document:choose-save-path", payload),
    writeSavedFile: (payload) =>
      ipcRenderer.invoke("document:write-saved-file", payload),
    getRecentDocuments: () =>
      ipcRenderer.invoke("document:get-recent-documents"),
    clearRecentDocuments: () =>
      ipcRenderer.invoke("document:clear-recent-documents"),
  },
  localFonts: {
    listFonts: () => ipcRenderer.invoke("fonts:list"),
    readFont: (fontId) => ipcRenderer.invoke("fonts:read", fontId),
  },
  versions: {
    chrome: process.versions.chrome,
    electron: process.versions.electron,
    node: process.versions.node,
  },
});
