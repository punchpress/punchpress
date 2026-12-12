import { BoltIcon } from "@/components/icons/color";
import { DeleteIcon, DuplicateIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import {
  BackIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  FrontIcon,
} from "@/components/icons/layers";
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
    nodeId
      ? {
          icon: DuplicateIcon,
          label: "Duplicate",
          run: () => editor.duplicate(nodeId),
        }
      : null,
    nodeId
      ? {
          icon: FrontIcon,
          label: "To front",
          run: () => editor.bringToFront(nodeId),
        }
      : null,
    nodeId
      ? {
          icon: BackIcon,
          label: "To back",
          run: () => editor.sendToBack(nodeId),
        }
      : null,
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
  ].filter((action): action is NonNullable<typeof action> => action !== null);

  return (
    <StudioCard icon={BoltIcon} title="Quick actions">
      <div className="flex items-center justify-between">
        {actions.map((action) => (
          <Button
            aria-label={action.label}
            key={action.label}
            onClick={action.run}
            size="icon-toolbar"
            title={action.label}
            variant="ghost"
          >
            <Icon icon={action.icon} strokeWidth={1.7} />
          </Button>
        ))}
        <Button
          aria-label="Delete"
          onClick={() => editor.deleteSelected()}
          size="icon-toolbar"
          title="Delete"
          variant="destructive-outline"
        >
          <Icon icon={DeleteIcon} strokeWidth={1.7} />
        </Button>
      </div>
    </StudioCard>
  );
};
