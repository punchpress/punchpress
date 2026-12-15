import type { CSSProperties, ReactNode } from "react";
import { ExportIcon } from "@/components/icons/documents";
import { PanelLeftIcon, PanelRightIcon } from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { WorkspaceTabs } from "@/workspace/workspace-tabs";
import { DesignerTitleBar } from "../../designer/designer";
import type { useDocumentCommands } from "../../panels/document-commands/use-document-commands";
import { DocumentMenu } from "../../panels/layers-panel/document-menu";
import { useStudioPanels } from "./studio-panels";

const DESKTOP_DRAG_LEFT_INSET = {
  "--desktop-drag-left-inset": "88px",
} as CSSProperties;

export const StudioTitleBar = ({
  documentCommands,
  homeControls,
}: {
  homeControls?: ReactNode;
  documentCommands: ReturnType<typeof useDocumentCommands>;
}) => {
  return (
    <StudioHeader
      controls={homeControls}
      onExport={() => documentCommands.runDocumentCommandSafely("export")}
    >
      <div className="no-drag flex shrink-0 items-center">
        <DocumentMenu documentCommands={documentCommands} />
      </div>
      <WorkspaceTabs
        onCloseTab={documentCommands.closeTabSafely}
        onNewFile={() => documentCommands.runDocumentCommandSafely("new")}
      />
    </StudioHeader>
  );
};

export const StudioHeader = ({
  children,
  controls,
  onExport,
}: {
  controls?: ReactNode;
  children: ReactNode;
  onExport: () => void;
}) => {
  const panels = useStudioPanels();
  const isDesktopShell = Boolean(window.electron?.versions);

  return (
    <DesignerTitleBar
      className="items-center gap-1.5 pr-3 pl-[calc(var(--desktop-drag-left-inset)+--spacing(3))]"
      style={isDesktopShell ? DESKTOP_DRAG_LEFT_INSET : undefined}
    >
      {controls ? (
        children
      ) : (
        <div className="flex h-full min-w-0 items-center gap-1.5">
          {children}
        </div>
      )}
      {controls ?? (
        <div className="ml-auto flex shrink-0 items-center gap-px">
          {panels && (
            <>
              <Button
                aria-label="Toggle layers"
                className="no-drag rounded-r-none bg-(--pane-surface)"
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
                className="no-drag -ml-px rounded-l-none bg-(--pane-surface)"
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
            className="no-drag ms-3 rounded-tr-[8px_10px]"
            onClick={onExport}
            size="toolbar"
            title="Export (⌥⇧⌘S)"
          >
            <ExportIcon />
            Export
          </Button>
        </div>
      )}
    </DesignerTitleBar>
  );
};
