import { WorkspaceTabs } from "@/workspace/workspace-tabs";
import { DesignerTitleBar } from "../../designer/designer";
import { DesktopUpdateIndicator } from "../../editor/desktop-update-indicator";
import { DocumentMenu } from "../../panels/layers-panel/document-menu";
import { HistoryButtons } from "./history-buttons";

const DESKTOP_DRAG_LEFT_INSET = { "--desktop-drag-left-inset": "88px" };

// Studio's single top row: the logo menu, documents as pills, then undo and
// redo. On desktop it starts after the window's traffic lights.
export const StudioTitleBar = ({ documentCommands }) => {
  const isDesktopShell = Boolean(window.electron?.versions);

  return (
    <DesignerTitleBar
      className="items-center gap-1.5 pr-2 pl-[calc(var(--desktop-drag-left-inset)+--spacing(2))]"
      style={isDesktopShell ? DESKTOP_DRAG_LEFT_INSET : undefined}
    >
      <div className="no-drag flex shrink-0 items-center">
        <DocumentMenu documentCommands={documentCommands} />
      </div>
      <div aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
      <WorkspaceTabs
        onCloseTab={documentCommands.closeTabSafely}
        onNewFile={() => documentCommands.runDocumentCommandSafely("new")}
      />
      <div className="no-drag flex shrink-0 items-center gap-px">
        <HistoryButtons />
      </div>
      <DesktopUpdateIndicator />
    </DesignerTitleBar>
  );
};
