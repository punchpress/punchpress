import { DEFAULT_DOCUMENT_BASE_NAME } from "@punchpress/punch-schema";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import { EditorContext } from "@/editor-react/editor-context";
import { useEditorClipboardEvents } from "@/editor-react/use-editor-clipboard-events";
import { exposesEditorAutomationHandle } from "@/platform/editor-automation-handle";
import { createRoomAssetStore } from "@/platform/sync/room-asset-store";
import { roomLink } from "@/platform/sync/room-link";
import { getDocumentBaseName } from "@/platform/web-document-files";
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
import { WorkspaceContext } from "./workspace-context";
import {
  createFileOpenQueue,
  findLiveMatchingFileTab,
} from "./workspace-file-identity";

const SCRATCHPAD_TAB_ID = "scratchpad";

const createTabId = () => {
  return `tab-${crypto.randomUUID()}`;
};

const getFileKey = (fileHandle) => {
  if (!fileHandle) {
    return null;
  }

  return typeof fileHandle === "string" ? fileHandle : null;
};

const getTabTitle = (tab) => {
  if (tab.kind === "room") {
    return tab.baseName;
  }

  if (tab.kind === "scratchpad") {
    return "Scratchpad";
  }

  return tab.baseName || DEFAULT_DOCUMENT_BASE_NAME;
};

// With a room link the first tab is the room's document, in the
// scratchpad's place: never closed, never autosaved locally.
const createScratchpadTab = () =>
  roomLink
    ? {
        baseName: roomLink.roomId,
        editor: createConfiguredEditor(
          createRoomAssetStore(roomLink.serverUrl)
        ),
        fileHandle: null,
        fileKey: null,
        id: SCRATCHPAD_TAB_ID,
        kind: "room",
      }
    : {
        baseName: "Scratchpad",
        editor: createConfiguredEditor(),
        fileHandle: null,
        fileKey: null,
        id: SCRATCHPAD_TAB_ID,
        kind: "scratchpad",
      };

const createFileTab = ({ baseName = DEFAULT_DOCUMENT_BASE_NAME, editor }) => ({
  baseName,
  editor,
  fileHandle: null,
  fileKey: null,
  id: createTabId(),
  kind: "file",
});

export const WorkspaceProvider = ({ children }) => {
  const [tabs, setTabs] = useState(() => [createScratchpadTab()]);
  const tabsRef = useRef(tabs);
  const [activeTabId, setActiveTabId] = useState(SCRATCHPAD_TAB_ID);
  const mountedEditorRef = useRef(null);
  const scratchpadAutosaveRef = useRef(null);
  const tabSwitchRequestRef = useRef(0);
  const fileOpenQueueRef = useRef(null);

  if (!fileOpenQueueRef.current) {
    fileOpenQueueRef.current = createFileOpenQueue();
  }

  const updateTabs = useCallback((nextTabsOrUpdater) => {
    const nextTabs =
      typeof nextTabsOrUpdater === "function"
        ? nextTabsOrUpdater(tabsRef.current)
        : nextTabsOrUpdater;

    tabsRef.current = nextTabs;
    setTabs(nextTabs);
    return nextTabs;
  }, []);

  const scratchpadEditor = tabs[0].editor;
  const activeTab = tabs.find((tab) => tab.id === activeTabId) || tabs[0];
  const activeEditor = activeTab.editor;

  const dirtyTabIds = useDirtyTabIds(tabs);

  useEditorClipboardEvents(activeEditor);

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
    const previousEditor = mountedEditorRef.current;

    if (previousEditor && previousEditor !== activeEditor) {
      previousEditor.dispose();
    }

    activeEditor.mount();
    mountedEditorRef.current = activeEditor;

    if (exposesEditorAutomationHandle && typeof window !== "undefined") {
      window.__PUNCHPRESS_EDITOR__ = activeEditor;
    }

    return () => {
      if (mountedEditorRef.current === activeEditor) {
        activeEditor.dispose();
        mountedEditorRef.current = null;
      }

      if (
        exposesEditorAutomationHandle &&
        typeof window !== "undefined" &&
        window.__PUNCHPRESS_EDITOR__ === activeEditor
      ) {
        window.__PUNCHPRESS_EDITOR__ = undefined;
      }
    };
  }, [activeEditor]);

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
    async (tabId) => {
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
    (openedDocument) => {
      return fileOpenQueueRef.current(async () => {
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
        await editor.initializeLocalFonts().catch(() => undefined);
        const resolution = editor.loadDocument(openedDocument.contents);
        editor.markDocumentSaved();

        const nextTab = {
          baseName: getDocumentBaseName(openedDocument.fileName),
          editor,
          fileHandle: openedDocument.fileHandle,
          fileKey: getFileKey(openedDocument.fileHandle),
          id: createTabId(),
          kind: "file",
        };

        updateTabs([...tabsRef.current, nextTab]);
        await focusTab(nextTab.id);

        return resolution;
      });
    },
    [focusTab, updateTabs]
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

  const createNewFileTab = useCallback(
    (request = {}) => {
      const editor = createConfiguredEditor();
      const nextTab = createFileTab({
        baseName: request.baseName || DEFAULT_DOCUMENT_BASE_NAME,
        editor,
      });

      if (request.artboard) {
        editor.run(() => {
          const nodeId = editor.getState().addArtboardNode(
            {
              x: 0,
              y: 0,
            },
            {
              patch: {
                height: request.artboard.height,
                name: request.artboard.name,
                width: request.artboard.width,
              },
            }
          );

          if (nodeId) {
            editor.scheduleViewportFocus([nodeId], {
              paddingX: request.artboard.width * 0.1,
              paddingY: request.artboard.height * 0.1,
            });
          }
        });
      }

      updateTabs((currentTabs) => [...currentTabs, nextTab]);
      focusTab(nextTab.id);
    },
    [focusTab, updateTabs]
  );

  const updateTabFileIdentity = useCallback(
    (tabId, { baseName, fileHandle }) => {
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
          };
        })
      );
    },
    [updateTabs]
  );

  const updateActiveFileIdentity = useCallback(
    (identity) => {
      updateTabFileIdentity(activeTabId, identity);
    },
    [activeTabId, updateTabFileIdentity]
  );

  const closeTab = useCallback(
    (tabId) => {
      const currentTabs = tabsRef.current;
      const tabIndex = currentTabs.findIndex((tab) => tab.id === tabId);
      const tab = currentTabs[tabIndex];

      if (!(tab && tab.id !== SCRATCHPAD_TAB_ID)) {
        return;
      }

      const nextTabs = currentTabs.filter((entry) => entry.id !== tabId);
      const currentActiveTab =
        currentTabs.find((entry) => entry.id === activeTabId) || currentTabs[0];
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
      tabs.map((tab) => ({
        id: tab.id,
        isActive: tab.id === activeTabId,
        isClosable: tab.id !== SCRATCHPAD_TAB_ID,
        isDirty: dirtyTabIds.has(tab.id),
        kind: tab.kind,
        title: getTabTitle(tab),
        baseName: tab.baseName,
        editor: tab.editor,
        fileHandle: tab.fileHandle,
      })),
    [activeTabId, dirtyTabIds, tabs]
  );

  const value = useMemo(
    () => ({
      activeEditor,
      activeTab: {
        baseName: activeTab.baseName,
        editor: activeTab.editor,
        fileHandle: activeTab.fileHandle,
        id: activeTab.id,
        isDirty: dirtyTabIds.has(activeTab.id),
        kind: activeTab.kind,
        title: getTabTitle(activeTab),
      },
      closeTab,
      createNewFileTab,
      focusTab,
      openDocumentTab,
      openImageTab,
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
      openImageTab,
      scratchpadEditor,
      tabSummaries,
      updateActiveFileIdentity,
      updateTabFileIdentity,
    ]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      <EditorContext.Provider value={activeEditor}>
        {children}
      </EditorContext.Provider>
    </WorkspaceContext.Provider>
  );
};
