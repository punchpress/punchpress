import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import type { PunchPressContextMenuProps } from "../../embed/types";
import { NodeContextMenuItems } from "./node-context-menu-items";

// Studio's node menu, passed to the canvas `ContextMenu` slot.
export const NodeContextMenu = ({
  children,
  nodeId,
}: PunchPressContextMenuProps) => {
  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      {nodeId ? <NodeContextMenuItems nodeId={nodeId} /> : null}
    </ContextMenu>
  );
};
