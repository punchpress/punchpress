import type { ReactNode } from "react";
import { ExportIcon } from "@/components/icons/documents";
import { PanelLeftIcon, PanelRightIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { WorkspaceTabs } from "@/workspace/workspace-tabs";
import { DesignerTitleBar } from "../../designer/designer";
import { DesktopUpdateIndicator } from "../../editor/desktop-update-indicator";
import { DocumentMenu } from "../../panels/layers-panel/document-menu";
import { HistoryButtons } from "./history-buttons";
import { useStudioPanels } from "./studio-panels";
import { ZoomPill } from "./zoom-pill";

const DESKTOP_DRAG_LEFT_INSET = { "--desktop-drag-left-inset": "88px" };

// Studio's single top row: the logo menu, documents as pills, then undo and
// redo. On desktop it starts after the window's traffic lights.
export const StudioTitleBar = ({ documentCommands }) => {
  return (
    <StudioHeader
      onExport={() => documentCommands.runDocumentCommandSafely("export")}
    >
      <div className="no-drag flex shrink-0 items-center">
        <DocumentMenu documentCommands={documentCommands} />
      </div>
      <div aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
      <WorkspaceTabs
        onCloseTab={documentCommands.closeTabSafely}
        onNewFile={() => documentCommands.runDocumentCommandSafely("new")}
      />
    </StudioHeader>
  );
};

export const StudioHeader = ({
  children,
  onExport,
}: {
  children: ReactNode;
  onExport: () => void;
}) => {
  const panels = useStudioPanels();
  const isDesktopShell = Boolean(window.electron?.versions);

  return (
    <DesignerTitleBar
      className="items-center gap-1.5 pr-2 pl-[calc(var(--desktop-drag-left-inset)+--spacing(2))]"
      style={isDesktopShell ? DESKTOP_DRAG_LEFT_INSET : undefined}
    >
      {children}
      <div className="no-drag flex shrink-0 items-center gap-px">
        <div className="studio-history flex">
          <HistoryButtons />
        </div>
        <ZoomPill className="studio-zoom" />
        {panels && (
          <>
            <div aria-hidden="true" className="mx-1.5 h-4 w-px bg-border" />
            <Button
              aria-label="Toggle layers"
              aria-pressed={panels.layers}
              onClick={panels.toggleLayers}
              size="icon-toolbar"
              title="Layers"
              variant="ghost"
            >
              <PanelLeftIcon />
            </Button>
            <Button
              aria-label="Toggle properties"
              aria-pressed={panels.inspector}
              onClick={panels.toggleInspector}
              size="icon-toolbar"
              title="Properties"
              variant="ghost"
            >
              <PanelRightIcon />
            </Button>
          </>
        )}
        <Button
          className="ms-2"
          onClick={onExport}
          size="toolbar"
          title="Export (⌘E)"
        >
          <ExportIcon />
          Export
        </Button>
      </div>
      <DesktopUpdateIndicator />
    </DesignerTitleBar>
  );
};
