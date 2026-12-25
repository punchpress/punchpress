import type {
  DesktopOpenedFolderResult,
  DesktopOpenedMultiFileResult,
} from "@punchpress/desktop-ipc";
import { DEFAULT_DOCUMENT_BASE_NAME } from "@punchpress/punch-schema";
import { type MutableRefObject, useCallback } from "react";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import {
  getDocumentBaseName,
  normalizeOpenedMultiFile,
  type PunchOpenedDocumentFile,
  type PunchOpenedMultiFileCanvas,
} from "@/platform/web-document-files";
import {
  normalizeDesktopFolder,
  type OpenedFolderWorkspace,
} from "@/platform/web-folder-workspace";
import {
  createImageDocumentEditor,
  type OpenedImage,
} from "./create-image-document-editor";
import type { NewFileTabRequest } from "./workspace-context";
import {
  type createFileOpenQueue,
  findLiveMatchingFileTab,
} from "./workspace-file-identity";
import {
  createFileTab,
  createTabId,
  getFileKey,
  loadOpenedDocumentIntoEditor,
} from "./workspace-tab-helpers";
import type { WorkspaceTab } from "./workspace-types";

type TabsUpdater =
  | WorkspaceTab[]
  | ((currentTabs: WorkspaceTab[]) => WorkspaceTab[]);

interface UseWorkspaceTabOpenersOptions {
  enqueueFileOpen: ReturnType<typeof createFileOpenQueue>;
  focusTab: (tabId: string) => Promise<void>;
  tabsRef: MutableRefObject<WorkspaceTab[]>;
  updateTabs: (nextTabsOrUpdater: TabsUpdater) => WorkspaceTab[];
}

export const useWorkspaceTabOpeners = ({
  enqueueFileOpen,
  focusTab,
  tabsRef,
  updateTabs,
}: UseWorkspaceTabOpenersOptions) => {
  const openDocumentTab = useCallback(
    (
      openedDocument: PunchOpenedDocumentFile,
      { background = false }: { background?: boolean } = {}
    ) => {
      return enqueueFileOpen(async () => {
        const existingTab = await findLiveMatchingFileTab(
          () => tabsRef.current,
          openedDocument.fileHandle
        );

        if (existingTab) {
          if (!background) await focusTab(existingTab.id);
          const stillOpen = await findLiveMatchingFileTab(
            () => tabsRef.current,
            openedDocument.fileHandle
          );

          if (stillOpen) {
            return {
              missingFonts: [],
              replacementFont: null,
              tabId: stillOpen.id,
            };
          }
        }

        const editor = createConfiguredEditor();
        const resolution = await loadOpenedDocumentIntoEditor(
          editor,
          openedDocument
        ).catch((error) => {
          editor.dispose();
          throw error;
        });

        editor.document.markSaved();

        const nextTab: WorkspaceTab = {
          baseName: getDocumentBaseName(openedDocument.fileName),
          editor,
          fileHandle: openedDocument.fileHandle,
          fileKey: getFileKey(openedDocument.fileHandle),
          id: createTabId(),
          kind: "file",
          storageKind:
            typeof openedDocument.contents === "string" ? "svg" : "design",
        };

        updateTabs([...tabsRef.current, nextTab]);
        if (!background) await focusTab(nextTab.id);

        return { ...resolution, editor, tabId: nextTab.id };
      });
    },
    [enqueueFileOpen, focusTab, tabsRef, updateTabs]
  );

  const openFolderTab = useCallback(
    (openedFolder: DesktopOpenedFolderResult | OpenedFolderWorkspace) => {
      return enqueueFileOpen(async () => {
        const existingTab = await findLiveMatchingFileTab(
          () => tabsRef.current,
          openedFolder.folderHandle
        );

        if (existingTab) {
          await focusTab(existingTab.id);
          const stillOpen = await findLiveMatchingFileTab(
            () => tabsRef.current,
            openedFolder.folderHandle
          );

          if (stillOpen) {
            return {
              empty: false,
              folderName: openedFolder.folderName,
              missingFonts: [],
              replacementFont: null,
              tier: 1,
            };
          }
        }

        const editor = createConfiguredEditor();
        await editor.nodes.fonts.initializeLocal().catch(() => undefined);
        const normalizedFolder =
          typeof openedFolder.folderHandle === "string"
            ? normalizeDesktopFolder(openedFolder as DesktopOpenedFolderResult)
            : (openedFolder as OpenedFolderWorkspace);
        if (!normalizedFolder) {
          editor.dispose();
          return {
            empty: true,
            folderName: openedFolder.folderName,
            missingFonts: [],
            replacementFont: null,
            tier: 1,
          };
        }
        const resolution =
          await editor.document.loadFolderWorkspace(normalizedFolder);

        if (resolution.empty) {
          editor.dispose();
          return resolution;
        }

        editor.document.markSaved();

        const nextTab: WorkspaceTab = {
          baseName: openedFolder.folderName || DEFAULT_DOCUMENT_BASE_NAME,
          editor,
          fileHandle: openedFolder.folderHandle,
          fileKey: getFileKey(openedFolder.folderHandle),
          id: createTabId(),
          kind: "file",
          storageKind: "folder",
        };

        updateTabs([...tabsRef.current, nextTab]);
        await focusTab(nextTab.id);

        return resolution;
      });
    },
    [enqueueFileOpen, focusTab, tabsRef, updateTabs]
  );

  const openImageTab = useCallback(
    async (openedImage: OpenedImage) => {
      const { baseName, editor } = await createImageDocumentEditor(openedImage);
      const nextTab = createFileTab({ baseName, editor });

      updateTabs((currentTabs) => [...currentTabs, nextTab]);
      await focusTab(nextTab.id);
    },
    [focusTab, updateTabs]
  );

  const openMultiFileTab = useCallback(
    (
      openedMultiFile: DesktopOpenedMultiFileResult | PunchOpenedMultiFileCanvas
    ) => {
      return enqueueFileOpen(async () => {
        const normalized = normalizeOpenedMultiFile(
          openedMultiFile as DesktopOpenedMultiFileResult
        );
        const editor = createConfiguredEditor();
        await editor.nodes.fonts.initializeLocal().catch(() => undefined);
        const resolution =
          await editor.document.loadMultiFileCanvas(normalized);

        editor.document.markSaved();

        const nextTab = createFileTab({
          baseName: resolution.title || DEFAULT_DOCUMENT_BASE_NAME,
          editor,
        });

        updateTabs([...tabsRef.current, nextTab]);
        await focusTab(nextTab.id);

        return { ...resolution, editor };
      });
    },
    [enqueueFileOpen, focusTab, tabsRef, updateTabs]
  );

  const createNewFileTab = useCallback(
    (request: NewFileTabRequest = {}) => {
      const editor = createConfiguredEditor();
      const nextTab = createFileTab({
        baseName: request.baseName || DEFAULT_DOCUMENT_BASE_NAME,
        editor,
      });

      const { artboards } = request;
      if (artboards?.length) {
        editor.run(() => {
          for (const { x, y, ...patch } of artboards) {
            editor.getState().addArtboardNode({ x, y }, { patch });
          }
        });
        editor.viewport.fitDocument();
      }

      updateTabs((currentTabs) => [...currentTabs, nextTab]);
      void focusTab(nextTab.id);
    },
    [focusTab, updateTabs]
  );

  return {
    createNewFileTab,
    openDocumentTab,
    openFolderTab,
    openImageTab,
    openMultiFileTab,
  };
};
