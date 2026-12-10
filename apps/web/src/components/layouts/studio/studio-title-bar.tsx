import { WorkspaceTabs } from "@/workspace/workspace-tabs";
import { DesignerTitleBar } from "../../designer/designer";
import { DesktopUpdateIndicator } from "../../editor/desktop-update-indicator";
import { DocumentMenu } from "../../panels/layers-panel/document-menu";
import { HistoryButtons } from "./history-buttons";

// Studio's single top row: the logo menu, documents as pills, then undo and
// redo.
export const StudioTitleBar = ({ documentCommands }) => {
  return (
    <DesignerTitleBar className="items-center gap-1.5 pr-2 pl-[calc(var(--desktop-drag-left-inset)+--spacing(2))]">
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
