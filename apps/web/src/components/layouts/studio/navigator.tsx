import { useEffect, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons/editing";
import { ThumbnailImage } from "@/components/panels/layers-panel/layer-thumbnail-frame";
import { Button } from "@/components/ui/button";
import { PopoverTitle } from "@/components/ui/popover";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";

export const NavigatorPanel = () => {
  const editor = useEditor();
  const ids = useEditorValue((e) =>
    e.getChildNodeIds().filter((id: string) => e.isNodeEffectivelyVisible(id))
  ) as string[];
  const zoom = useEditorViewportValue((e) => e.zoom);
  return (
    <>
      <div className="flex items-center justify-between">
        <PopoverTitle>Navigator</PopoverTitle>
        <span className="text-muted-foreground tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
      </div>
      {ids.length > 0 && <Overview ids={ids} />}
      <div className="flex items-center gap-1">
        <Button
          aria-label="Zoom out"
          onClick={() => editor.zoomOut()}
          size="icon-toolbar"
          variant="ghost"
        >
          <MinusIcon />
        </Button>
        <Button
          className="flex-1"
          disabled={!ids.length}
          onClick={() => editor.scheduleViewportFocus(ids)}
          size="toolbar"
          variant="outline"
        >
          Fit all
        </Button>
        <Button
          className="flex-1"
          onClick={() => editor.zoomTo(1)}
          size="toolbar"
          variant="outline"
        >
          100%
        </Button>
        <Button
          aria-label="Zoom in"
          onClick={() => editor.zoomIn()}
          size="icon-toolbar"
          variant="ghost"
        >
          <PlusIcon />
        </Button>
      </div>
    </>
  );
};
const WIDTH = 216;
const HEIGHT = 134;
const Overview = ({ ids }: { ids: string[] }) => {
  const editor = useEditor();
  const host = editor.hostRef;
  const [size, setSize] = useState({
    width: host?.clientWidth ?? 0,
    height: host?.clientHeight ?? 0,
  });
  useEffect(() => {
    if (!host) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setSize({ width: host.clientWidth, height: host.clientHeight })
    );
    observer.observe(host);
    return () => observer.disconnect();
  }, [host]);
  useEditorValue((_, state) => state.nodes);
  const { x, y, zoom } = useEditorViewportValue((e) => e.viewport);
  const bounds = editor.getSelectionBounds(ids);
  if (!bounds) {
    return null;
  }
  const scale = Math.min(
    (WIDTH - 18) / Math.max(1, bounds.maxX - bounds.minX),
    (HEIGHT - 18) / Math.max(1, bounds.maxY - bounds.minY)
  );
  const left = WIDTH / 2 - ((bounds.minX + bounds.maxX) * scale) / 2;
  const top = HEIGHT / 2 - ((bounds.minY + bounds.maxY) * scale) / 2;
  const width = size.width / zoom;
  const height = size.height / zoom;
  const pan = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    editor.moveViewportTo({
      x:
        (((event.clientX - rect.left) * WIDTH) / rect.width - left) / scale -
        width / 2,
      y:
        (((event.clientY - rect.top) * HEIGHT) / rect.height - top) / scale -
        height / 2,
    });
  };
  return (
    <div
      aria-label="Canvas overview"
      className="bg-muted relative cursor-crosshair touch-none overflow-hidden rounded-(--chrome-radius) select-none"
      onPointerDown={(event) => {
        if (event.button === 0) {
          event.currentTarget.setPointerCapture(event.pointerId);
          pan(event);
        }
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          pan(event);
        }
      }}
      role="img"
      style={{ width: WIDTH, height: HEIGHT }}
    >
      {ids.map((id) => {
        const node = editor.getNode(id);
        const box = editor.getNodeWorldBounds(id);
        if (!box) {
          return null;
        }
        return (
          <div
            className="pointer-events-none absolute overflow-hidden [&_canvas]:size-full! [&_img]:size-full!"
            key={id}
            style={{
              backgroundColor:
                node?.type === "artboard"
                  ? (node.background ?? undefined)
                  : undefined,
              left: left + box.minX * scale,
              top: top + box.minY * scale,
              width: box.width * scale,
              height: box.height * scale,
            }}
          >
            <ThumbnailImage nodeId={id} part="content" />
          </div>
        );
      })}
      <div
        className="pointer-events-none absolute border-[1.5px] border-(--canvas-selected) shadow-[0_0_0_500px_rgb(0_0_0/22%)]"
        style={{
          left: left + x * scale,
          top: top + y * scale,
          width: Math.max(3, width * scale),
          height: Math.max(3, height * scale),
        }}
      />
    </div>
  );
};
