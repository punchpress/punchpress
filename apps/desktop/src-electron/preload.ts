import {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_INVOKE_CHANNELS,
  DESKTOP_SEND_CHANNELS,
  type DesktopEventArgs,
  type DesktopEventChannel,
  type DesktopInvokeArgs,
  type DesktopInvokeChannel,
  type DesktopInvokeResult,
  type DesktopSendArgs,
  type DesktopSendChannel,
  type DesktopUnsubscribe,
  type PunchPressDesktopBridge,
} from "@punchpress/desktop-ipc";
import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron";

declare const __PUNCHPRESS_RELEASE__: PunchPressDesktopBridge["updaterCommands"]["currentRelease"];

const invokeDesktop = <Channel extends DesktopInvokeChannel>(
  channel: Channel,
  ...args: DesktopInvokeArgs<Channel>
): Promise<DesktopInvokeResult<Channel>> => {
  return ipcRenderer.invoke(channel, ...args);
};

const sendDesktop = <Channel extends DesktopSendChannel>(
  channel: Channel,
  ...args: DesktopSendArgs<Channel>
): void => {
  ipcRenderer.send(channel, ...args);
};

const onDesktopEvent = <Channel extends DesktopEventChannel>(
  channel: Channel,
  callback: (...args: DesktopEventArgs<Channel>) => void
): DesktopUnsubscribe => {
  const listener = (_event: IpcRendererEvent, ...args: unknown[]) => {
    callback(...(args as DesktopEventArgs<Channel>));
  };

  ipcRenderer.on(channel, listener);

  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
};

const desktopBridge: PunchPressDesktopBridge = {
  imageTools: {
    configured: () =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.imageToolsConfigured),
    save: (key) => invokeDesktop(DESKTOP_INVOKE_CHANNELS.imageToolsSave, key),
    run: (upload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.imageToolsRun, upload),
    cancel: (id) => invokeDesktop(DESKTOP_INVOKE_CHANNELS.imageToolsCancel, id),
  },
  agentTools: {
    onCancel: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.agentToolCancel, callback),
    onRequest: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.agentToolCall, callback),
    openDocument: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentOpenDocument, payload),
    readImage: (filePath) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentReadImage, filePath),
    reply: (requestId, reply) => {
      sendDesktop(DESKTOP_SEND_CHANNELS.agentToolResult, requestId, reply);
    },
    writeExport: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentWriteExport, payload),
  },
  agents: {
    add: (agentId) => invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentsAdd, agentId),
    getStatus: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentsGetStatus),
    onChange: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.agentsChanged, callback),
    remove: (agentId) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.agentsRemove, agentId),
  },
  appMenu: {
    updateState: (state) => {
      sendDesktop(DESKTOP_SEND_CHANNELS.appMenuUpdateState, state);
    },
  },
  assets: {
    isSearchAvailable: Boolean(process.env.MAGNIFIC_API_KEY),
  },
  documentCommands: {
    markReady: () => {
      sendDesktop(DESKTOP_SEND_CHANNELS.documentRendererReady);
    },
    onBeforeClose: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.documentBeforeClose, callback),
    onCommand: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.documentCommand, callback),
    onOpenDocument: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.documentOpenFile, callback),
    onRecentDocumentsChanged: (callback) =>
      onDesktopEvent(
        DESKTOP_EVENT_CHANNELS.documentRecentDocumentsChanged,
        callback
      ),
    respondBeforeClose: (requestId, shouldClose) => {
      sendDesktop(
        DESKTOP_SEND_CHANNELS.documentCloseResponse,
        requestId,
        shouldClose
      );
    },
  },
  documentFiles: {
    chooseExportDirectory: (fileNames) =>
      invokeDesktop(
        DESKTOP_INVOKE_CHANNELS.documentChooseExportDirectory,
        fileNames
      ),
    chooseSavePath: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentChooseSavePath, payload),
    clearRecentDocuments: () =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentClearRecentDocuments),
    getRecentPreview: (filePath) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentGetRecentPreview, filePath),
    getRecentDocuments: () =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentGetRecentDocuments),
    openDocument: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentOpen),
    openFolder: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentOpenFolder),
    openRecentDocument: (filePath) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentOpenRecent, filePath),
    openSvg: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentOpenSvg),
    saveDocument: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentSave, payload),
    saveFolder: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentSaveFolder, payload),
    writeExportBatch: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentWriteExportBatch, payload),
    writeSavedFile: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.documentWriteSavedFile, payload),
  },
  editorCommands: {
    onCommand: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.editorCommand, callback),
  },
  exportTargets: {
    chooseFolder: () =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsChooseFolder),
    reveal: (id) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsReveal, id),
    delete: (targetId) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsDelete, targetId),
    list: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsList),
    onChange: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.exportTargetsChanged, callback),
    openUrl: (url) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsOpenUrl, url),
    run: (payload) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsRun, payload),
    save: (target) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.exportTargetsSave, target),
  },
  localFonts: {
    listFonts: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.fontsList),
    readFont: (fontId) =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.fontsRead, fontId),
  },
  updaterCommands: {
    check: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.updaterCheck),
    currentRelease: __PUNCHPRESS_RELEASE__,
    onShow: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.updaterShow, callback),
    getStatus: () => invokeDesktop(DESKTOP_INVOKE_CHANNELS.updaterGetStatus),
    onStatusChange: (callback) =>
      onDesktopEvent(DESKTOP_EVENT_CHANNELS.updaterStatusChanged, callback),
    restartToUpdate: () =>
      invokeDesktop(DESKTOP_INVOKE_CHANNELS.updaterRestartAndInstall),
  },
  versions: {
    chrome: process.versions.chrome,
    electron: process.versions.electron,
    node: process.versions.node,
  },
};

contextBridge.exposeInMainWorld("electron", desktopBridge);
