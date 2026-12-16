import {
  cloneElement,
  type MouseEvent,
  type ReactElement,
  useCallback,
  useRef,
  useState,
} from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useComponents } from "../../embed/components-context";

export const CanvasSurfaceContextMenu = ({
  children,
}: {
  children: ReactElement<{
    onContextMenuCapture?: (event: MouseEvent<HTMLElement>) => void;
  }>;
}) => {
  const editor = useEditor();
  const { ContextMenu } = useComponents();
  const [contextMenuNodeId, setContextMenuNodeId] = useState<string | null>(
    null
  );
  const pendingNodeIdRef = useRef<string | null>(null);

  const handleContextMenuCapture = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      children.props.onContextMenuCapture?.(event);

      const target = event.target;
      const anchor =
        target instanceof Element
          ? target.closest<HTMLElement>("[data-canvas-context-node-id]")
          : null;
      const rawNodeId = anchor?.dataset.canvasContextNodeId ?? null;

      if (!rawNodeId) {
        pendingNodeIdRef.current = null;
        setContextMenuNodeId(null);
        return;
      }

      const resolveMode = anchor?.dataset.canvasContextResolve;
      const resolvedNodeId =
        resolveMode === "selection-target"
          ? editor.nodes.getSelectionTargetId(rawNodeId) || rawNodeId
          : rawNodeId;

      if (
        (resolveMode === "selection-target" || resolveMode === "direct") &&
        !editor.selection.isSelected(resolvedNodeId)
      ) {
        editor.selection.select(resolvedNodeId);
      }

      pendingNodeIdRef.current = resolvedNodeId;
      setContextMenuNodeId(resolvedNodeId);
    },
    [children.props, editor]
  );

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      pendingNodeIdRef.current = null;
      setContextMenuNodeId(null);
      return;
    }

    if (pendingNodeIdRef.current) {
      setContextMenuNodeId(pendingNodeIdRef.current);
    }
  }, []);

  if (!ContextMenu) {
    return children;
  }

  return (
    <ContextMenu
      nodeId={contextMenuNodeId}
      onOpenChange={handleOpenChange}
      open={contextMenuNodeId !== null}
    >
      {cloneElement(children, {
        onContextMenuCapture: handleContextMenuCapture,
      })}
    </ContextMenu>
  );
};
