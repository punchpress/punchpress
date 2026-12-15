import type { Editor } from "@punchpress/engine";
import { DEFAULT_DOCUMENT_BASE_NAME } from "@punchpress/punch-schema";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import {
  getShadowRecovery,
  getShadowRecoveryKey,
} from "@/platform/shadow-recovery";
import { createRoomAssetStore } from "@/platform/sync/room-asset-store";
import { roomLink } from "@/platform/sync/room-link";
import type {
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
} from "@/platform/web-document-files";
import type { WorkspaceStorageKind, WorkspaceTab } from "./workspace-types";

export const HOME_TAB_ID = "home";
export const SCRATCHPAD_TAB_ID = "scratchpad";
const LEADING_DOT_SLASH_RE = /^\.\//;

export const loadOpenedDocumentIntoEditor = async (
  editor: Editor,
  openedDocument: PunchOpenedDocumentFile
) => {
  if (openedDocument.projectFonts?.length) {
    editor.nodes.fonts.setProject(openedDocument.projectFonts);
  }
  await editor.nodes.fonts.initializeLocal().catch(() => undefined);

  if (typeof openedDocument.contents !== "string")
    return editor.document.design.load(new Uint8Array(openedDocument.contents));
  if (!openedDocument.contents.trimStart().startsWith("<")) {
    return editor.document.load(openedDocument.contents);
  }

  const resolveAssetBytes = openedDocument.assets
    ? (relativePath: string) =>
        openedDocument.assets?.[
          relativePath.replace(LEADING_DOT_SLASH_RE, "")
        ] ?? null
    : undefined;
  const resolution = await editor.document.loadSvg(openedDocument.contents, {
    resolveAssetBytes,
  });

  if (resolution.isPunchPressSvg) {
    return resolution;
  }

  const shadowKey = getShadowRecoveryKey(
    openedDocument.fileHandle,
    openedDocument.fileName
  );
  const shadowRecovery = await getShadowRecovery(shadowKey);

  return shadowRecovery
    ? {
        ...resolution,
        shadowRecovery,
        strippedSvgSource: openedDocument.contents,
      }
    : resolution;
};

export const createTabId = () => {
  return `tab-${crypto.randomUUID()}`;
};

export const getFileKey = (fileHandle: PunchDocumentHandle) => {
  if (!fileHandle) {
    return null;
  }

  return typeof fileHandle === "string" ? fileHandle : null;
};

export const getTabTitle = (tab: WorkspaceTab) => {
  if (tab.kind === "room") {
    return tab.baseName;
  }

  if (tab.kind === "scratchpad") {
    return "Scratchpad";
  }

  return tab.baseName || DEFAULT_DOCUMENT_BASE_NAME;
};

export const createScratchpadTab = (): WorkspaceTab =>
  roomLink
    ? {
        baseName: roomLink.roomId,
        editor: createConfiguredEditor({
          assets: createRoomAssetStore(roomLink.serverUrl),
        }),
        fileHandle: null,
        fileKey: null,
        id: SCRATCHPAD_TAB_ID,
        kind: "room",
        storageKind: "svg",
      }
    : {
        baseName: "Scratchpad",
        editor: createConfiguredEditor(),
        fileHandle: null,
        fileKey: null,
        id: SCRATCHPAD_TAB_ID,
        kind: "scratchpad",
        storageKind: "svg",
      };

export const createFileTab = ({
  baseName = DEFAULT_DOCUMENT_BASE_NAME,
  editor,
  storageKind = "design",
}: {
  baseName?: string;
  editor: Editor;
  storageKind?: WorkspaceStorageKind;
}): WorkspaceTab => ({
  baseName,
  editor,
  fileHandle: null,
  fileKey: null,
  id: createTabId(),
  kind: "file",
  storageKind,
});
