import type {
  DesktopAgentBridgeRequest,
  DesktopAgentEditResult,
  DesktopAgentId,
  DesktopAgentSetupSnapshot,
  DesktopAgentToolReply,
  DesktopAgentWriteExportPayload,
  DesktopExportTargetsBridge,
  DesktopExportTarget,
  DesktopExportTargetInput,
  DesktopExportTargetRunPayload,
  DesktopExportTargetRunResult,
  DesktopRuntimeVersions,
  DesktopUpdateStatus,
} from "./agent-and-export-types";
import type {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_INVOKE_CHANNELS,
  DESKTOP_SEND_CHANNELS,
} from "./channels";
import type {
  DesktopBinaryData,
  DesktopChooseSavePathPayload,
  DesktopChooseSavePathResult,
  DesktopDocumentFileResult,
  DesktopLocalFont,
  DesktopOpenedFolderResult,
  DesktopOpenedItem,
  DesktopRecentDocument,
  DesktopSaveDocumentPayload,
  DesktopSaveFileResult,
  DesktopSaveFolderPayload,
  DesktopSaveFolderResult,
  DesktopWriteExportBatchPayload,
  DesktopWriteSavedFilePayload,
} from "./document-types";
import type { ImageToolsBridge, ImageToolsContract } from "./image-tools";
import type {
  DesktopAppMenuState,
  DesktopDocumentCommand,
  DesktopEditorCommand,
} from "./menu-types";

export interface DesktopInvokeContract extends ImageToolsContract {
  [DESKTOP_INVOKE_CHANNELS.agentWriteExport]: {
    args: [payload: DesktopAgentWriteExportPayload];
    result: string;
  };
  [DESKTOP_INVOKE_CHANNELS.agentsAdd]: {
    args: [agentId: DesktopAgentId];
    result: DesktopAgentEditResult;
  };
  [DESKTOP_INVOKE_CHANNELS.agentsGetStatus]: {
    args: [];
    result: DesktopAgentSetupSnapshot;
  };
  [DESKTOP_INVOKE_CHANNELS.agentsRemove]: {
    args: [agentId: DesktopAgentId];
    result: DesktopAgentEditResult;
  };
  [DESKTOP_INVOKE_CHANNELS.documentChooseExportDirectory]: {
    args: [fileNames: readonly string[]];
    result: string | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentChooseSavePath]: {
    args: [payload: DesktopChooseSavePathPayload];
    result: DesktopChooseSavePathResult | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentClearRecentDocuments]: {
    args: [];
    result: void;
  };
  [DESKTOP_INVOKE_CHANNELS.documentGetRecentPreview]: {
    args: [filePath: string];
    result: ArrayBuffer | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentGetRecentDocuments]: {
    args: [];
    result: DesktopRecentDocument[];
  };
  [DESKTOP_INVOKE_CHANNELS.documentOpen]: {
    args: [];
    result: DesktopOpenedItem | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentOpenFolder]: {
    args: [];
    result: DesktopOpenedFolderResult | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentOpenRecent]: {
    args: [filePath: string];
    result: DesktopDocumentFileResult | DesktopOpenedFolderResult | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentOpenSvg]: {
    args: [];
    result: DesktopDocumentFileResult | null;
  };
  [DESKTOP_INVOKE_CHANNELS.documentSave]: {
    args: [payload: DesktopSaveDocumentPayload];
    result: DesktopSaveFileResult;
  };
  [DESKTOP_INVOKE_CHANNELS.documentSaveFolder]: {
    args: [payload: DesktopSaveFolderPayload];
    result: DesktopSaveFolderResult;
  };
  [DESKTOP_INVOKE_CHANNELS.documentWriteExportBatch]: {
    args: [payload: DesktopWriteExportBatchPayload];
    result: boolean;
  };
  [DESKTOP_INVOKE_CHANNELS.documentWriteSavedFile]: {
    args: [payload: DesktopWriteSavedFilePayload];
    result: void;
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsDelete]: {
    args: [targetId: string];
    result: DesktopExportTarget[];
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsChooseFolder]: {
    args: [];
    result: string | null;
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsReveal]: {
    args: [targetId: string];
    result: boolean;
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsList]: {
    args: [];
    result: DesktopExportTarget[];
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsOpenUrl]: {
    args: [url: string];
    result: boolean;
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsRun]: {
    args: [payload: DesktopExportTargetRunPayload];
    result: DesktopExportTargetRunResult;
  };
  [DESKTOP_INVOKE_CHANNELS.exportTargetsSave]: {
    args: [target: DesktopExportTargetInput];
    result: DesktopExportTarget[];
  };
  [DESKTOP_INVOKE_CHANNELS.fontsList]: {
    args: [];
    result: DesktopLocalFont[];
  };
  [DESKTOP_INVOKE_CHANNELS.fontsRead]: {
    args: [fontId: string];
    result: DesktopBinaryData | null;
  };
  [DESKTOP_INVOKE_CHANNELS.updaterCheck]: {
    args: [];
    result: void;
  };
  [DESKTOP_INVOKE_CHANNELS.updaterGetStatus]: {
    args: [];
    result: DesktopUpdateStatus;
  };
  [DESKTOP_INVOKE_CHANNELS.updaterRestartAndInstall]: {
    args: [];
    result: void;
  };
}

export type DesktopInvokeChannel = keyof DesktopInvokeContract;
export type DesktopInvokeArgs<Channel extends DesktopInvokeChannel> =
  DesktopInvokeContract[Channel]["args"];
export type DesktopInvokeResult<Channel extends DesktopInvokeChannel> =
  DesktopInvokeContract[Channel]["result"];

export interface DesktopSendContract {
  [DESKTOP_SEND_CHANNELS.agentToolResult]: [
    requestId: string,
    reply: DesktopAgentToolReply,
  ];
  [DESKTOP_SEND_CHANNELS.appMenuUpdateState]: [state: DesktopAppMenuState];
  [DESKTOP_SEND_CHANNELS.documentCloseResponse]: [
    requestId: number,
    shouldClose: boolean,
  ];
  [DESKTOP_SEND_CHANNELS.documentRendererReady]: [];
}

export type DesktopSendChannel = keyof DesktopSendContract;
export type DesktopSendArgs<Channel extends DesktopSendChannel> =
  DesktopSendContract[Channel];

export interface DesktopEventContract {
  [DESKTOP_EVENT_CHANNELS.agentToolCall]: [
    requestId: string,
    request: DesktopAgentBridgeRequest,
  ];
  [DESKTOP_EVENT_CHANNELS.agentToolCancel]: [requestId: string];
  [DESKTOP_EVENT_CHANNELS.agentsChanged]: [];
  [DESKTOP_EVENT_CHANNELS.documentBeforeClose]: [requestId: number];
  [DESKTOP_EVENT_CHANNELS.documentCommand]: [command: DesktopDocumentCommand];
  [DESKTOP_EVENT_CHANNELS.documentOpenFile]: [
    openedDocument: DesktopOpenedItem,
  ];
  [DESKTOP_EVENT_CHANNELS.documentRecentDocumentsChanged]: [];
  [DESKTOP_EVENT_CHANNELS.editorCommand]: [command: DesktopEditorCommand];
  [DESKTOP_EVENT_CHANNELS.exportTargetsChanged]: [];
  [DESKTOP_EVENT_CHANNELS.updaterShow]: [];
  [DESKTOP_EVENT_CHANNELS.updaterStatusChanged]: [status: DesktopUpdateStatus];
}

export type DesktopEventChannel = keyof DesktopEventContract;
export type DesktopEventArgs<Channel extends DesktopEventChannel> =
  DesktopEventContract[Channel];

export type DesktopUnsubscribe = () => void;

export interface PunchPressDesktopBridge extends ImageToolsBridge {
  agentTools: {
    onRequest: (
      callback: (requestId: string, request: DesktopAgentBridgeRequest) => void
    ) => DesktopUnsubscribe;
    onCancel: (callback: (requestId: string) => void) => DesktopUnsubscribe;
    reply: (requestId: string, reply: DesktopAgentToolReply) => void;
    writeExport: (payload: DesktopAgentWriteExportPayload) => Promise<string>;
  };
  agents: {
    add: (agentId: DesktopAgentId) => Promise<DesktopAgentEditResult>;
    getStatus: () => Promise<DesktopAgentSetupSnapshot>;
    onChange: (callback: () => void) => DesktopUnsubscribe;
    remove: (agentId: DesktopAgentId) => Promise<DesktopAgentEditResult>;
  };
  appMenu: {
    updateState: (state: DesktopAppMenuState) => void;
  };
  assets: {
    isSearchAvailable: boolean;
  };
  documentCommands: {
    markReady: () => void;
    onBeforeClose: (
      callback: (requestId: number) => void
    ) => DesktopUnsubscribe;
    onCommand: (
      callback: (command: DesktopDocumentCommand) => void
    ) => DesktopUnsubscribe;
    onOpenDocument: (
      callback: (openedDocument: DesktopOpenedItem) => void
    ) => DesktopUnsubscribe;
    onRecentDocumentsChanged: (callback: () => void) => DesktopUnsubscribe;
    respondBeforeClose: (requestId: number, shouldClose: boolean) => void;
  };
  documentFiles: {
    chooseExportDirectory: (
      fileNames: readonly string[]
    ) => Promise<string | null>;
    chooseSavePath: (
      payload: DesktopChooseSavePathPayload
    ) => Promise<DesktopChooseSavePathResult | null>;
    clearRecentDocuments: () => Promise<void>;
    getRecentPreview: (filePath: string) => Promise<ArrayBuffer | null>;
    getRecentDocuments: () => Promise<DesktopRecentDocument[]>;
    openDocument: () => Promise<DesktopOpenedItem | null>;
    openFolder: () => Promise<DesktopOpenedFolderResult | null>;
    openRecentDocument: (
      filePath: string
    ) => Promise<DesktopDocumentFileResult | DesktopOpenedFolderResult | null>;
    openSvg: () => Promise<DesktopDocumentFileResult | null>;
    saveDocument: (
      payload: DesktopSaveDocumentPayload
    ) => Promise<DesktopSaveFileResult>;
    saveFolder: (
      payload: DesktopSaveFolderPayload
    ) => Promise<DesktopSaveFolderResult>;
    writeExportBatch: (
      payload: DesktopWriteExportBatchPayload
    ) => Promise<boolean>;
    writeSavedFile: (payload: DesktopWriteSavedFilePayload) => Promise<void>;
  };
  editorCommands: {
    onCommand: (
      callback: (command: DesktopEditorCommand) => void
    ) => DesktopUnsubscribe;
  };
  exportTargets: DesktopExportTargetsBridge;
  localFonts: {
    listFonts: () => Promise<DesktopLocalFont[]>;
    readFont: (fontId: string) => Promise<DesktopBinaryData | null>;
  };
  updaterCommands: {
    check: () => Promise<void>;
    currentRelease: { version: string; notes: string };
    onShow: (callback: () => void) => DesktopUnsubscribe;
    getStatus: () => Promise<DesktopUpdateStatus>;
    onStatusChange: (
      callback: (status: DesktopUpdateStatus) => void
    ) => DesktopUnsubscribe;
    restartToUpdate: () => Promise<void>;
  };
  versions: DesktopRuntimeVersions;
}
