import { ExportIcon, ImageIcon } from "@/components/icons/documents";
import { SendIcon } from "@/components/icons/status";
import {
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuSubPopup,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useContainer } from "@/embed/container-context";
import { getExportTargetFrameIds } from "@/platform/export-targets";
import { requestLayerExport } from "@/platform/use-export-request";
import { useExportTargets } from "@/platform/use-export-targets";
import { useRunExportTarget } from "@/platform/use-run-export-target";

interface FrameExportContextMenuItemsProps {
  targetNodeIds: string[];
}

export const FrameExportContextMenuItems = ({
  targetNodeIds,
}: FrameExportContextMenuItemsProps) => {
  const editor = useEditor();
  const cover = useEditorValue(
    (current) => current.document.design.coverFrameId
  );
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
      {targetNodeIds.length === 1 && targetFrameIds[0] === targetNodeIds[0] && (
        <ContextMenuItem
          disabled={cover === targetNodeIds[0]}
          onClick={() => editor.document.design.setCover(targetNodeIds[0])}
        >
          <ImageIcon />
          Set as Thumbnail
        </ContextMenuItem>
      )}
      <ContextMenuItem
        onClick={() => requestLayerExport(container, targetNodeIds)}
      >
        <ExportIcon />
        {targetFrameIds.length === 1 && targetNodeIds.length === 1
          ? "Export frame…"
          : "Export selection…"}
      </ContextMenuItem>
      {targetFrameIds.length > 0 && targets.length > 0 && (
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <SendIcon />
            Send To
          </ContextMenuSubTrigger>
          <ContextMenuSubPopup>
            {targets.map((target) => (
              <ContextMenuItem
                key={target.id}
                onClick={() => runExportTarget(target, targetFrameIds)}
              >
                <SendIcon /> {target.name}
                <span className="text-muted-foreground ms-auto ps-5 text-xs">
                  {target.output === "design"
                    ? "Full .design"
                    : target.output === "proof"
                      ? "JPG"
                      : target.output === "print"
                        ? "PNG"
                        : target.output === "vector"
                          ? "SVG"
                          : ""}
                </span>
              </ContextMenuItem>
            ))}
          </ContextMenuSubPopup>
        </ContextMenuSub>
      )}
    </>
  );
};
