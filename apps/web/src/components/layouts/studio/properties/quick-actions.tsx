import { HugeiconsIcon } from "@hugeicons/react";
import {
  Copy01Icon,
  Delete02Icon,
  FlashIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  LayerBringToFrontIcon,
  LayerSendToBackIcon,
} from "@hugeicons-pro/core-stroke-rounded";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../../editor-react/use-editor";
import { usePropertiesPanelLayout } from "../../../panels/properties/use-properties-panel-layout";
import { StudioCard } from "./studio-card";

// One-click actions for the selection, the way Illustrator's Properties
// panel ends.
export const QuickActionsCard = () => {
  const editor = useEditor();
  const layout = usePropertiesPanelLayout();
  const { nodeId } = layout;

  if (!layout.canDelete) {
    return null;
  }

  const actions = [
    nodeId && {
      icon: Copy01Icon,
      label: "Duplicate",
      run: () => editor.duplicate(nodeId),
    },
    nodeId && {
      icon: LayerBringToFrontIcon,
      label: "To front",
      run: () => editor.bringToFront(nodeId),
    },
    nodeId && {
      icon: LayerSendToBackIcon,
      label: "To back",
      run: () => editor.sendToBack(nodeId),
    },
    {
      icon: FlipHorizontalIcon,
      label: "Flip horizontal",
      run: () => editor.flip("horizontal"),
    },
    {
      icon: FlipVerticalIcon,
      label: "Flip vertical",
      run: () => editor.flip("vertical"),
    },
  ].filter(Boolean);

  return (
    <StudioCard icon={FlashIcon} title="Quick actions">
      <div className="grid grid-cols-2 gap-1">
        {actions.map((action) => (
          <Button
            className="justify-start"
            key={action.label}
            onClick={action.run}
            size="toolbar"
            variant="outline"
          >
            <HugeiconsIcon icon={action.icon} strokeWidth={1.7} />
            {action.label}
          </Button>
        ))}
        <Button
          className="justify-start"
          onClick={() => editor.deleteSelected()}
          size="toolbar"
          variant="destructive-outline"
        >
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.7} />
          Delete
        </Button>
      </div>
    </StudioCard>
  );
};
