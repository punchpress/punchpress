import type { ReactElement } from "react";
import { useComponents } from "../../embed/components-context";

// Wraps a canvas trigger in the host's context menu slot, if any.
export const CanvasContextMenu = ({
  children,
  nodeId,
}: {
  children: ReactElement;
  nodeId: string | null;
}) => {
  const { ContextMenu } = useComponents();

  return ContextMenu ? (
    <ContextMenu nodeId={nodeId}>{children}</ContextMenu>
  ) : (
    children
  );
};
