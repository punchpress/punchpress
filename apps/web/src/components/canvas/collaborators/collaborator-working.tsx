import { useEditorSelectionDragSurfaceValue } from "../../../editor-react/use-editor-selection-drag-surface-value";
import { usePixelHalo } from "../../../platform/collaboration/use-pixel-halo";

export const CollaboratorWorking = ({
  names,
  nodeId,
  zoom,
}: {
  names: string[];
  nodeId: string;
  zoom: number;
}) => {
  const bounds = useEditorSelectionDragSurfaceValue((editor) => {
    if (!editor.nodes.get(nodeId) || !editor.nodes.isEffectivelyVisible(nodeId))
      return null;
    const frame = editor.nodes.getWorldBounds(nodeId);
    if (!frame) return null;
    const drag = editor.selection.preview.drag;
    const delta = drag?.nodeIds?.includes(nodeId) ? drag.delta : null;
    return {
      x: frame.minX + (delta?.x ?? 0),
      y: frame.minY + (delta?.y ?? 0),
      width: (frame.maxX - frame.minX) * zoom,
      height: (frame.maxY - frame.minY) * zoom,
    };
  });
  if (!bounds) return null;
  const status =
    names.length === 1
      ? `${names[0]} is working`
      : `${names.length} agents working`;
  return (
    <WorkingHalo {...bounds} nodeId={nodeId} status={status} zoom={zoom} />
  );
};

const WorkingHalo = ({
  x,
  y,
  width,
  height,
  nodeId,
  status,
  zoom,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  nodeId: string;
  status: string;
  zoom: number;
}) => {
  const { edges, badge } = usePixelHalo(x, y, width, height, zoom);
  return (
    <div
      className="absolute origin-top-left"
      data-agent-working={nodeId}
      style={{
        width,
        height,
        left: x,
        top: y,
        transform: `scale(${1 / zoom})`,
      }}
    >
      <div aria-hidden="true" className="[&>canvas]:absolute" ref={edges}>
        <canvas />
        <canvas />
        <canvas />
        <canvas />
      </div>
      <div
        className="text-foreground absolute right-0 flex h-6 items-center gap-1.5 text-[12px] font-medium whitespace-nowrap"
        style={{ top: width < 240 ? -74 : -52 }}
      >
        <canvas
          aria-hidden="true"
          className="size-[15px] shrink-0"
          height={36}
          ref={badge}
          width={36}
        />
        <span className="max-w-44 truncate">{status}</span>
      </div>
    </div>
  );
};
