import { useEditor } from "../../../editor-react/use-editor";
import { getHostRectFromCanvasBounds } from "../canvas-overlay/canvas-overlay-geometry";

// The dashed outline of a comment region, in world coordinates.
export const RegionBox = ({
  rect,
}: {
  rect: { h: number; w: number; x: number; y: number };
}) => {
  const editor = useEditor();
  const host = getHostRectFromCanvasBounds(editor, {
    height: rect.h,
    minX: rect.x,
    minY: rect.y,
    width: rect.w,
  });

  if (!host) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute rounded-[2px] border-(--canvas-selected) border-[1.5px] border-dashed bg-(--canvas-selected)/6"
      data-comment-region=""
      style={{
        height: host.height,
        left: host.left,
        top: host.top,
        width: host.width,
      }}
    />
  );
};
