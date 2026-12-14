import { ExportIcon } from "@/components/icons/documents";
import { SendIcon } from "@/components/icons/status";
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useContainer } from "@/embed/container-context";
import {
  formatSendToTargetLabel,
  getExportTargetFrameIds,
} from "@/platform/export-targets";
import { requestLayerExport } from "@/platform/use-export-request";
import { useExportTargets } from "@/platform/use-export-targets";
import { useRunExportTarget } from "@/platform/use-run-export-target";

interface FrameExportContextMenuItemsProps {
  targetNodeIds: string[];
}

export const FrameExportContextMenuItems = ({
  targetNodeIds,
}: FrameExportContextMenuItemsProps) => {
  const container = useContainer();
  const { targets } = useExportTargets();
  const runExportTarget = useRunExportTarget();
  const targetFrameIds = useEditorValue((editor) =>
    getExportTargetFrameIds(editor, targetNodeIds)
  );

  if (!targetNodeIds.length) {
    return null;
  }

  return (
    <>
      <ContextMenuSeparator />
      <ContextMenuItem
        onClick={() => requestLayerExport(container, targetNodeIds)}
      >
        <ExportIcon />
        {targetFrameIds.length === 1 && targetNodeIds.length === 1
          ? "Export frame…"
          : "Export selection…"}
      </ContextMenuItem>
      {targetFrameIds.length > 0 &&
        targets.map((target) => (
          <ContextMenuItem
            key={target.id}
            onClick={() => runExportTarget(target, targetFrameIds)}
          >
            <SendIcon />
            {formatSendToTargetLabel(target.name, targetFrameIds.length)}
          </ContextMenuItem>
        ))}
    </>
  );
};
