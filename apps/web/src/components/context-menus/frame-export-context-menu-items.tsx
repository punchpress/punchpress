import { SendIcon } from "@/components/icons/status";

import {
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { useEditorValue } from "@/editor-react/use-editor-value";
import {
  formatSendToTargetLabel,
  getExportTargetFrameIds,
} from "@/platform/export-targets";
import { useExportTargets } from "@/platform/use-export-targets";
import { useRunExportTarget } from "@/platform/use-run-export-target";

interface FrameExportContextMenuItemsProps {
  targetNodeIds: string[];
}

export const FrameExportContextMenuItems = ({
  targetNodeIds,
}: FrameExportContextMenuItemsProps) => {
  const { targets } = useExportTargets();
  const runExportTarget = useRunExportTarget();
  const targetFrameIds = useEditorValue((editor) =>
    getExportTargetFrameIds(editor, targetNodeIds)
  );

  if (targets.length === 0 || targetFrameIds.length === 0) {
    return null;
  }

  return (
    <>
      <ContextMenuSeparator />
      {targets.map((target) => (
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
