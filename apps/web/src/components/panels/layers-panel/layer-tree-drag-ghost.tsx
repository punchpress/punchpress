import type { CSSProperties, ReactNode, Ref } from "react";
import { useEditorValue } from "@/editor-react/use-editor-value";

export const LayerTreeDragGhost = ({
  nodeId,
  children,
  ref,
  style,
}: {
  nodeId: string;
  children: ReactNode;
  ref: Ref<HTMLDivElement>;
  style: CSSProperties;
}) => {
  const count = useEditorValue((e) =>
    e.selection.isSelected(nodeId) ? e.selection.ids.length : 1
  );
  return (
    <div
      ref={ref}
      style={style}
      inert
      data-layer-drag={nodeId}
      className="pointer-events-none relative rounded-(--chrome-radius) bg-(--pane-surface)"
    >
      {children}
      {count > 1 && (
        <span className="text-background absolute end-2 top-1/2 -translate-y-1/2 rounded-full bg-(--selection-accent) px-1.5 text-(length:--chrome-text-sm) font-semibold tabular-nums">
          {count}
        </span>
      )}
    </div>
  );
};
