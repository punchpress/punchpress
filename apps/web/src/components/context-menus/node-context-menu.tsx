import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { PunchPressContextMenuProps } from "../../embed/types";
import { NodeContextMenuItems } from "./node-context-menu-items";

export const NodeContextMenu = ({
  children,
  nodeId,
  onOpenChange,
  open,
}: PunchPressContextMenuProps) => {
  const showItems = Boolean(nodeId) && (open === undefined || open);

  return (
    <ContextMenu onOpenChange={onOpenChange} open={open}>
      <ContextMenuTrigger render={children} />
      {showItems && nodeId ? <NodeContextMenuItems nodeId={nodeId} /> : null}
    </ContextMenu>
  );
};
