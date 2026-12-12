import { DEFAULT_DOCUMENT_BASE_NAME } from "@punchpress/punch-schema";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import {
  getShadowRecovery,
  getShadowRecoveryKey,
} from "@/platform/shadow-recovery";
import { createRoomAssetStore } from "@/platform/sync/room-asset-store";
import { roomLink } from "@/platform/sync/room-link";
import {
  getDocumentBaseName,
  normalizeOpenedMultiFile,
} from "@/platform/web-document-files";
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

const SCRATCHPAD_TAB_ID = "scratchpad";
const LEADING_DOT_SLASH_RE = /^\.\//;

const loadOpenedDocumentIntoEditor = async (editor, openedDocument) => {
  if (openedDocument.projectFonts?.length) {
    editor.setProjectFonts(openedDocument.projectFonts);
  }
  await editor.initializeLocalFonts().catch(() => undefined);

  if (!openedDocument.contents.trimStart().startsWith("<")) {
    return editor.loadDocument(openedDocument.contents);
  }

  const resolveAssetBytes = openedDocument.assets
    ? (relativePath: string) =>
        openedDocument.assets?.[
          relativePath.replace(LEADING_DOT_SLASH_RE, "")
        ] ?? null
    : undefined;
  const resolution = await editor.loadSvgDocument(openedDocument.contents, {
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

const createFileTab = ({
  baseName = DEFAULT_DOCUMENT_BASE_NAME,
  editor,
  storageKind = "svg",
}) => ({
  baseName,
  editor,
  fileHandle: null,
  fileKey: null,
  id: createTabId(),
  kind: "file",
  storageKind,
});

export const WorkspaceProvider = ({ children }) => {
  const [tabs, setTabs] = useState(() => [createScratchpadTab()]);
  const tabsRef = useRef(tabs);
  const [activeTabId, setActiveTabId] = useState(SCRATCHPAD_TAB_ID);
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
        const resolution = await loadOpenedDocumentIntoEditor(
          editor,
          openedDocument
        );

        editor.markDocumentSaved();

        const nextTab = {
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
    [focusTab, updateTabs]
  );

  const openFolderTab = useCallback(
    (openedFolder) => {
      return fileOpenQueueRef.current(async () => {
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
        const resolution = await editor.loadFolderWorkspace(openedFolder);

        if (resolution.empty) {
          editor.dispose();
          return resolution;
        }

        editor.markDocumentSaved();

        const nextTab = {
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

  const openMultiFileTab = useCallback(
    (openedMultiFile) => {
      return fileOpenQueueRef.current(async () => {
        const normalized = normalizeOpenedMultiFile(openedMultiFile);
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
    [focusTab, updateTabs]
  );

  const createNewFileTab = useCallback(
    (request: NewFileTabRequest = {}) => {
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
      void focusTab(nextTab.id);
    },
    [focusTab, updateTabs]
  );

  const updateTabFileIdentity = useCallback(
    (tabId, { baseName, fileHandle, storageKind }) => {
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
