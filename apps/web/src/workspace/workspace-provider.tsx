import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { roomLink } from "@/platform/sync/room-link";
import { createScratchpadAutosave } from "./scratchpad-autosave";
import {
  loadScratchpadDocument,
  saveScratchpadDocument,
} from "./scratchpad-storage";
import { useDirtyTabIds } from "./use-dirty-tab-ids";
import { useWorkspaceTabOpeners } from "./use-workspace-tab-openers";
import { WorkspaceContext } from "./workspace-context";
import { createFileOpenQueue } from "./workspace-file-identity";
import {
  createScratchpadTab,
  getTabTitle,
  HOME_TAB_ID,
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
  const [activeTabId, setActiveTabId] = useState(
    roomLink ? SCRATCHPAD_TAB_ID : HOME_TAB_ID
  );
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

  const [scratchpadReady, setScratchpadReady] = useState(Boolean(roomLink));
  const lastEditorTabIdRef = useRef<string>(SCRATCHPAD_TAB_ID);
  if (
    activeTabId !== HOME_TAB_ID &&
    tabs.some((tab: WorkspaceTab) => tab.id === activeTabId)
  ) {
    lastEditorTabIdRef.current = activeTabId;
  }
  const scratchpadEditor = tabs[0].editor;
  const resolvedEditorTabId =
    activeTabId === HOME_TAB_ID ? lastEditorTabIdRef.current : activeTabId;
  const activeTab =
    tabs.find((tab: WorkspaceTab) => tab.id === resolvedEditorTabId) || tabs[0];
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

        scratchpadEditor.document.load(contents);
        scratchpadEditor.document.markSaved();
      })
      .catch((error) => {
        console.error(error);
      })
      .finally(() => {
        if (!canceled) {
          setScratchpadReady(true);
        }
      });

    return () => {
      canceled = true;
    };
  }, [scratchpadEditor]);

  useEffect(() => {
    if (roomLink || !scratchpadReady) {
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
  }, [scratchpadEditor, scratchpadReady]);

  const focusTab = useCallback(
    async (tabId: string) => {
      const requestId = ++tabSwitchRequestRef.current;
      if (activeTabId === SCRATCHPAD_TAB_ID && tabId !== SCRATCHPAD_TAB_ID) {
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
    [activeTabId]
  );

  const {
    createNewFileTab,
    openDocumentTab,
    openFolderTab,
    openImageTab,
    openMultiFileTab,
  } = useWorkspaceTabOpeners({
    enqueueFileOpen,
    focusTab,
    tabsRef,
    updateTabs,
  });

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
      if (activeTabId === tabId)
        setActiveTabId(
          nextTabs.length === 1 && !roomLink ? HOME_TAB_ID : nextActiveTab.id
        );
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
      isHome: activeTabId === HOME_TAB_ID,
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
      roomEditor: roomLink ? scratchpadEditor : null,
      tabs: tabSummaries,
      updateActiveFileIdentity,
      updateTabFileIdentity,
    }),
    [
      activeEditor,
      activeTabId,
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
      {scratchpadReady ? children : null}
    </WorkspaceContext.Provider>
  );
};
