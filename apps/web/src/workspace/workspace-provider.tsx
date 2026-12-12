import type {
  DesktopOpenedFolderResult,
  DesktopOpenedMultiFileResult,
} from "@punchpress/desktop-ipc";
import { DEFAULT_DOCUMENT_BASE_NAME } from "@punchpress/punch-schema";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import { roomLink } from "@/platform/sync/room-link";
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
import { createScratchpadAutosave } from "./scratchpad-autosave";
import {
  loadScratchpadDocument,
  saveScratchpadDocument,
} from "./scratchpad-storage";
import { useDirtyTabIds } from "./use-dirty-tab-ids";
import { type NewFileTabRequest, WorkspaceContext } from "./workspace-context";
import {
  createFileOpenQueue,
  findLiveMatchingFileTab,
} from "./workspace-file-identity";
import {
  createFileTab,
  createScratchpadTab,
  createTabId,
  getFileKey,
  getTabTitle,
  loadOpenedDocumentIntoEditor,
  SCRATCHPAD_TAB_ID,
} from "./workspace-tab-helpers";
import type {
  WorkspaceContextValue,
  WorkspaceFileIdentityUpdate,
  WorkspaceTab,
} from "./workspace-types";

type TabsUpdater =
  | WorkspaceTab[]
  | ((currentTabs: WorkspaceTab[]) => WorkspaceTab[]);

export const WorkspaceProvider = ({ children }: { children: ReactNode }) => {
  const [tabs, setTabs] = useState<WorkspaceTab[]>(() => [
    createScratchpadTab(),
  ]);
  const tabsRef = useRef<WorkspaceTab[]>(tabs);
  const [activeTabId, setActiveTabId] = useState(SCRATCHPAD_TAB_ID);
  const scratchpadAutosaveRef = useRef<ReturnType<
    typeof createScratchpadAutosave
  > | null>(null);
  const tabSwitchRequestRef = useRef(0);
  const fileOpenQueueRef = useRef<ReturnType<
    typeof createFileOpenQueue
  > | null>(null);

  if (!fileOpenQueueRef.current) {
    fileOpenQueueRef.current = createFileOpenQueue();
  }
  const enqueueFileOpen = fileOpenQueueRef.current;

  const updateTabs: (nextTabsOrUpdater: TabsUpdater) => WorkspaceTab[] =
    useCallback((nextTabsOrUpdater: TabsUpdater) => {
      const nextTabs =
        typeof nextTabsOrUpdater === "function"
          ? nextTabsOrUpdater(tabsRef.current)
          : nextTabsOrUpdater;

      tabsRef.current = nextTabs;
      setTabs(nextTabs);
      return nextTabs;
    }, []);

  const scratchpadEditor = tabs[0].editor;
  const activeTab =
    tabs.find((tab: WorkspaceTab) => tab.id === activeTabId) || tabs[0];
  const activeEditor = activeTab.editor;

  const dirtyTabIds = useDirtyTabIds(tabs);

  useEffect(() => {
    if (roomLink) {
      return;
    }

    let canceled = false;

    loadScratchpadDocument()
      .then((contents) => {
        if (canceled || !contents) {
          return;
        }

        scratchpadEditor.loadDocument(contents);
        scratchpadEditor.markDocumentSaved();
        updateTabs((currentTabs) => [...currentTabs]);
      })
      .catch((error) => {
        console.error(error);
      });

    return () => {
      canceled = true;
    };
  }, [scratchpadEditor, updateTabs]);

  useEffect(() => {
    if (roomLink) {
      return;
    }

    const autosave = createScratchpadAutosave(
      scratchpadEditor,
      saveScratchpadDocument
    );
    scratchpadAutosaveRef.current = autosave;

    return () => {
      scratchpadAutosaveRef.current = null;
      autosave.dispose().catch(console.error);
    };
  }, [scratchpadEditor]);

  const focusTab = useCallback(
    async (tabId: string) => {
      const requestId = ++tabSwitchRequestRef.current;
      if (activeTab.kind === "scratchpad" && tabId !== SCRATCHPAD_TAB_ID) {
        try {
          await scratchpadAutosaveRef.current?.flush();
        } catch (error) {
          console.error(error);
          return;
        }
      }

      if (requestId === tabSwitchRequestRef.current) {
        setActiveTabId(tabId);
      }
    },
    [activeTab.kind]
  );

  const openDocumentTab = useCallback(
    (openedDocument: PunchOpenedDocumentFile) => {
      return enqueueFileOpen(async () => {
        const existingTab = await findLiveMatchingFileTab(
          () => tabsRef.current,
          openedDocument.fileHandle
        );

        if (existingTab) {
          await focusTab(existingTab.id);
          const stillOpen = await findLiveMatchingFileTab(
            () => tabsRef.current,
            openedDocument.fileHandle
          );

          if (stillOpen) {
            return { missingFonts: [], replacementFont: null };
          }
        }

        const editor = createConfiguredEditor();
        const resolution = await loadOpenedDocumentIntoEditor(
          editor,
          openedDocument
        );

        editor.markDocumentSaved();

        const nextTab: WorkspaceTab = {
          baseName: getDocumentBaseName(openedDocument.fileName),
          editor,
          fileHandle: openedDocument.fileHandle,
          fileKey: getFileKey(openedDocument.fileHandle),
          id: createTabId(),
          kind: "file",
          storageKind: "svg",
        };

        updateTabs([...tabsRef.current, nextTab]);
        await focusTab(nextTab.id);

        return { ...resolution, editor };
      });
    },
    [enqueueFileOpen, focusTab, updateTabs]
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
        await editor.initializeLocalFonts().catch(() => undefined);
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
        const resolution = await editor.loadFolderWorkspace(normalizedFolder);

        if (resolution.empty) {
          editor.dispose();
          return resolution;
        }

        editor.markDocumentSaved();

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
    [enqueueFileOpen, focusTab, updateTabs]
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
        await editor.initializeLocalFonts().catch(() => undefined);
        const resolution = await editor.loadMultiFileCanvas(normalized);

        editor.markDocumentSaved();

        const nextTab = createFileTab({
          baseName: resolution.title || DEFAULT_DOCUMENT_BASE_NAME,
          editor,
        });

        updateTabs([...tabsRef.current, nextTab]);
        await focusTab(nextTab.id);

        return { ...resolution, editor };
      });
    },
    [enqueueFileOpen, focusTab, updateTabs]
  );

  const createNewFileTab = useCallback(
    (request: NewFileTabRequest = {}) => {
      const editor = createConfiguredEditor();
      const nextTab = createFileTab({
        baseName: request.baseName || DEFAULT_DOCUMENT_BASE_NAME,
        editor,
      });

      const artboard = request.artboard;
      if (artboard) {
        editor.run(() => {
          const nodeId = editor.getState().addArtboardNode(
            {
              x: 0,
              y: 0,
            },
            {
              patch: {
                height: artboard.height,
                name: artboard.name,
                width: artboard.width,
              },
            }
          );

          if (nodeId) {
            editor.scheduleViewportFocus([nodeId], {
              paddingX: artboard.width * 0.1,
              paddingY: artboard.height * 0.1,
            });
          }
        });
      }

      updateTabs((currentTabs) => [...currentTabs, nextTab]);
      void focusTab(nextTab.id);
    },
    [focusTab, updateTabs]
  );

  const updateTabFileIdentity = useCallback(
    (
      tabId: string,
      { baseName, fileHandle, storageKind }: WorkspaceFileIdentityUpdate
    ) => {
      updateTabs((currentTabs) =>
        currentTabs.map((tab) => {
          if (tab.id !== tabId || tab.kind !== "file") {
            return tab;
          }

          return {
            ...tab,
            baseName: baseName || tab.baseName,
            fileHandle: fileHandle || tab.fileHandle,
            fileKey: typeof fileHandle === "string" ? fileHandle : tab.fileKey,
            storageKind: storageKind || tab.storageKind || "svg",
          };
        })
      );
    },
    [updateTabs]
  );

  const updateActiveFileIdentity = useCallback(
    (identity: WorkspaceFileIdentityUpdate) => {
      updateTabFileIdentity(activeTabId, identity);
    },
    [activeTabId, updateTabFileIdentity]
  );

  const closeTab = useCallback(
    (tabId: string) => {
      const currentTabs = tabsRef.current;
      const tabIndex = currentTabs.findIndex(
        (tab: WorkspaceTab) => tab.id === tabId
      );
      const tab = currentTabs[tabIndex];

      if (!(tab && tab.id !== SCRATCHPAD_TAB_ID)) {
        return;
      }

      const nextTabs = currentTabs.filter(
        (entry: WorkspaceTab) => entry.id !== tabId
      );
      const currentActiveTab =
        currentTabs.find((entry: WorkspaceTab) => entry.id === activeTabId) ||
        currentTabs[0];
      const nextActiveTab =
        activeTabId === tabId
          ? nextTabs[Math.max(0, tabIndex - 1)] || nextTabs[0]
          : currentActiveTab;

      tab.editor.dispose();
      updateTabs(nextTabs);
      setActiveTabId(nextActiveTab.id);
    },
    [activeTabId, updateTabs]
  );

  const tabSummaries = useMemo(
    () =>
      tabs.map((tab: WorkspaceTab) => ({
        baseName: tab.baseName,
        editor: tab.editor,
        fileHandle: tab.fileHandle,
        id: tab.id,
        isActive: tab.id === activeTabId,
        isClosable: tab.id !== SCRATCHPAD_TAB_ID,
        isDirty: dirtyTabIds.has(tab.id),
        kind: tab.kind,
        storageKind: tab.storageKind || "svg",
        title: getTabTitle(tab),
      })),
    [activeTabId, dirtyTabIds, tabs]
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      activeEditor,
      activeTab: {
        baseName: activeTab.baseName,
        editor: activeTab.editor,
        fileHandle: activeTab.fileHandle,
        id: activeTab.id,
        isDirty: dirtyTabIds.has(activeTab.id),
        kind: activeTab.kind,
        storageKind: activeTab.storageKind || "svg",
        title: getTabTitle(activeTab),
      },
      closeTab,
      createNewFileTab,
      focusTab,
      openDocumentTab,
      openFolderTab,
      openImageTab,
      openMultiFileTab,
      // The room tab's editor, whichever tab is active (room mode only).
      roomEditor: roomLink ? scratchpadEditor : null,
      tabs: tabSummaries,
      updateActiveFileIdentity,
      updateTabFileIdentity,
    }),
    [
      activeEditor,
      activeTab,
      dirtyTabIds,
      closeTab,
      createNewFileTab,
      focusTab,
      openDocumentTab,
      openFolderTab,
      openImageTab,
      openMultiFileTab,
      scratchpadEditor,
      tabSummaries,
      updateActiveFileIdentity,
      updateTabFileIdentity,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
};
