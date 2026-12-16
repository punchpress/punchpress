export const DESKTOP_INVOKE_CHANNELS = {
  agentWriteExport: "agent:write-export",
  agentsAdd: "agents:add",
  agentsGetStatus: "agents:get-status",
  agentsRemove: "agents:remove",
  documentChooseExportDirectory: "document:choose-export-directory",
  documentChooseSavePath: "document:choose-save-path",
  documentClearRecentDocuments: "document:clear-recent-documents",
  documentGetRecentPreview: "document:get-recent-preview",
  documentGetRecentDocuments: "document:get-recent-documents",
  documentOpen: "document:open",
  documentOpenFolder: "document:open-folder",
  documentOpenRecent: "document:open-recent",
  documentOpenSvg: "document:open-svg",
  documentSave: "document:save",
  documentSaveFolder: "document:save-folder",
  documentWriteExportBatch: "document:write-export-batch",
  documentWriteSavedFile: "document:write-saved-file",
  exportTargetsDelete: "export-targets:delete",
  exportTargetsChooseFolder: "export-targets:choose-folder",
  exportTargetsReveal: "export-targets:reveal",
  exportTargetsList: "export-targets:list",
  exportTargetsOpenUrl: "export-targets:open-url",
  exportTargetsRun: "export-targets:run",
  exportTargetsSave: "export-targets:save",
  fontsList: "fonts:list",
  fontsRead: "fonts:read",
  updaterCheck: "updater:check",
  updaterGetStatus: "updater:get-status",
  updaterRestartAndInstall: "updater:restart-and-install",
} as const;

export const DESKTOP_SEND_CHANNELS = {
  agentToolResult: "agent:tool-result",
  appMenuUpdateState: "app-menu:update-state",
  documentCloseResponse: "document:close-response",
  documentRendererReady: "document:renderer-ready",
} as const;

export const DESKTOP_EVENT_CHANNELS = {
  agentToolCall: "agent:tool-call",
  agentsChanged: "agents:changed",
  documentBeforeClose: "document:before-close",
  documentCommand: "document:command",
  documentOpenFile: "document:open-file",
  documentRecentDocumentsChanged: "document:recent-documents-changed",
  editorCommand: "editor:command",
  exportTargetsChanged: "export-targets:changed",
  updaterShow: "updater:show",
  updaterStatusChanged: "updater:status-changed",
} as const;

export const DESKTOP_IPC_CHANNELS = {
  event: DESKTOP_EVENT_CHANNELS,
  invoke: DESKTOP_INVOKE_CHANNELS,
  send: DESKTOP_SEND_CHANNELS,
} as const;
