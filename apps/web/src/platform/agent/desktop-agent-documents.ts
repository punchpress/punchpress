import {
  type AgentDocuments,
  type AgentIdentity,
  createLocalAgentSession,
  finishWorking,
} from "@punchpress/agent";
import type { Editor } from "@punchpress/engine";
import { saveDocumentTab } from "@/components/panels/document-commands/save-document-tab";
import { createConfiguredEditor } from "@/editor-react/create-configured-editor";
import {
  getDocumentBaseName,
  type PunchOpenedDocumentFile,
} from "@/platform/web-document-files";
import { getTabTitle } from "@/workspace/workspace-tab-helpers";
import type { WorkspaceContextValue } from "@/workspace/workspace-types";
import { encodeDesign } from "../design-files";
import { desktopAgentFiles } from "./desktop-agent-files";

export type AgentWorkspace = Pick<
  WorkspaceContextValue,
  | "activeEditor"
  | "focusTab"
  | "getTabs"
  | "isHome"
  | "openDocumentTab"
  | "updateTabFileIdentity"
>;

const ownTabIds = new Map<string, string>();

export const getAgentEditor = (
  { activeEditor, getTabs, isHome }: AgentWorkspace,
  agentId: string
) => {
  const ownTabId = ownTabIds.get(agentId);

  if (ownTabId) {
    const tab = getTabs().find(({ id }) => id === ownTabId);
    if (tab) return tab.editor;
    throw new Error(
      "The document you opened was closed. Use open_document to go on."
    );
  }

  if (isHome) {
    throw new Error(
      "No document is open. Use open_document to open or create one."
    );
  }

  return activeEditor;
};

export const isAgentEditorOpen = (
  workspace: AgentWorkspace,
  agentId: string,
  editor: Editor
) =>
  ownTabIds.has(agentId)
    ? workspace.getTabs().some((tab) => tab.editor === editor)
    : editor === workspace.activeEditor;

export const leaveDocuments = (
  { getTabs }: AgentWorkspace,
  agent: AgentIdentity
) => {
  ownTabIds.delete(agent.id);
  for (const { editor } of getTabs()) {
    finishWorking(createLocalAgentSession(editor, agent));
  }
};

export const createDesktopAgentDocuments = (
  getWorkspace: () => AgentWorkspace
): AgentDocuments => {
  const tabOf = (editor: Editor) => {
    const tab = getWorkspace()
      .getTabs()
      .find((entry) => entry.editor === editor);
    if (!tab) throw new Error("The document was closed.");
    return tab;
  };

  return {
    describe: (editor) => {
      const tab = tabOf(editor);
      return {
        name: getTabTitle(tab),
        path: typeof tab.fileHandle === "string" ? tab.fileHandle : null,
        unsaved:
          tab.kind === "file" && (editor.document.isDirty || !tab.fileHandle),
      };
    },
    open: async (agent, { create, path }) => {
      const tabId = path
        ? await openTab(getWorkspace, path, Boolean(create))
        : null;
      leaveDocuments(getWorkspace(), agent);
      if (tabId) ownTabIds.set(agent.id, tabId);
      return createLocalAgentSession(
        getAgentEditor(getWorkspace(), agent.id),
        agent
      );
    },
    save: async (editor) => {
      const tab = tabOf(editor);

      if (tab.kind !== "file") {
        throw new Error(
          `${getTabTitle(tab)} has no file. Use open_document with create to start one.`
        );
      }
      if (typeof tab.fileHandle !== "string") {
        throw new Error(
          "This document has never been saved, so it has no file. Ask the person to save it once, or start your own with open_document."
        );
      }

      const saved = await saveDocumentTab({
        tab,
        updateIdentity: getWorkspace().updateTabFileIdentity,
      });
      if (!saved) throw new Error("The save was canceled.");

      return { path: String(tabOf(editor).fileHandle) };
    },
  };
};

const openTab = async (
  getWorkspace: () => AgentWorkspace,
  path: string,
  create: boolean
) => {
  const openPaths = getWorkspace()
    .getTabs()
    .flatMap(({ fileHandle }) =>
      typeof fileHandle === "string" ? [fileHandle] : []
    );
  const opened = await desktopAgentFiles.openDocument({
    openPaths,
    path,
    ...(create ? { blank: await encodeBlankDesign(path) } : {}),
  });
  const { focusTab, getTabs, isHome, openDocumentTab } = getWorkspace();

  if (opened.kind === "read") {
    const { tabId } = await openDocumentTab(
      opened.document as PunchOpenedDocumentFile,
      { background: !isHome }
    );
    return tabId;
  }

  const tab = getTabs().find(({ fileHandle }) => fileHandle === opened.path);
  if (!tab) {
    throw new Error(`${opened.path} was closed just now. Retry.`);
  }
  if (isHome) focusTab(tab.id);
  return tab.id;
};

const encodeBlankDesign = async (path: string) => {
  const editor = createConfiguredEditor();
  try {
    const design = await encodeDesign(
      editor,
      getDocumentBaseName(path.split("/").at(-1))
    );
    return new Uint8Array(await design.arrayBuffer());
  } finally {
    editor.dispose();
  }
};
