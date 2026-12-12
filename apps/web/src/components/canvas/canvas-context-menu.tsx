import type { ReactElement } from "react";
import { useComponents } from "../../embed/components-context";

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
