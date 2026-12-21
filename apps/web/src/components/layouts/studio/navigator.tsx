import { useRef } from "react";
import { ThumbnailImage } from "@/components/panels/layers-panel/layer-thumbnail-frame";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";
import { useFitArea } from "@/editor-react/use-fit-area";
import { useNavigationAnnouncement } from "@/editor-react/use-navigation-announcement";
import { useTargetEvent } from "@/platform/use-target-event";
import { useStudioPanels } from "./studio-panels";

const padding = 8;

export const Navigator = () => {
  const panels = useStudioPanels();
  const announcement = useNavigationAnnouncement();
  return (
    <section aria-label="Navigator" className="studio-navigator">
      {panels?.navigator !== false && <Overview />}
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </section>
  );
};

const Overview = () => {
  const editor = useEditor();
  useEditorValue((_, state) => state.nodes);
  const ids = editor.nodes
    .getChildIds()
    .filter((id) => editor.nodes.isEffectivelyVisible(id));
  const bounds = editor.selection.getBounds(ids);
  if (!bounds) return null;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min(192 / w, 104 / h);
  const width = Math.max(40, w * scale + 2 * padding);
  const height = Math.max(40, h * scale + 2 * padding);
  const left = width / 2 - ((bounds.minX + bounds.maxX) * scale) / 2;
  const top = height / 2 - ((bounds.minY + bounds.maxY) * scale) / 2;
  return (
    <div
      className="navigator-map pointer-events-auto relative select-none"
      style={{ width, height }}
    >
      {ids.map((id) => {
        const node = editor.nodes.get(id);
        const box = editor.nodes.getWorldBounds(id);
        if (!box) return null;
        return (
          <div
            className="pointer-events-none absolute overflow-hidden drop-shadow-sm [&_canvas]:size-full! [&_img]:size-full!"
            key={id}
            style={{
              outline:
                node?.type === "artboard"
                  ? "1px solid var(--pane-border)"
                  : undefined,
              backgroundColor:
                node?.type === "artboard"
                  ? (node.background ?? "var(--background)")
                  : undefined,
              left: left + box.minX * scale,
              top: top + box.minY * scale,
              width: Math.max(1, box.width * scale),
              height: Math.max(1, box.height * scale),
            }}
          >
            <ThumbnailImage nodeId={id} part="content" />
          </div>
        );
      })}
      <ViewBox map={{ scale, left, top, width, height }} />
    </div>
  );
};

const ViewBox = ({
  map,
}: {
  map: {
    scale: number;
    left: number;
    top: number;
    width: number;
    height: number;
  };
}) => {
  const { scale, left, top, width, height } = map;
  const editor = useEditor();
  const area = useFitArea();
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    clientX: number;
    clientY: number;
    scale: number;
  } | null>(null);
  const stopDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    editor.viewport.setInteracting(false);
  };
  useTargetEvent(
    typeof window === "undefined" ? null : window,
    "blur",
    stopDrag
  );
  const { x, y, zoom } = useEditorViewportValue((e) => e.viewport.getState());
  const boxWidth = (area.width * scale) / zoom;
  const boxHeight = (area.height * scale) / zoom;
  const boxX = left + (x + area.x / zoom) * scale;
  const boxY = top + (y + area.y / zoom) * scale;
  const startX = Math.max(0, Math.min(width - 5, boxX));
  const startY = Math.max(0, Math.min(height - 5, boxY));
  return (
    <div
      aria-label="Canvas overview"
      role="img"
      className="absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={(event) => {
        if (event.button !== 0 || drag.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        editor.viewport.setInteracting(true);
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          editor.viewport.moveTo({
            x:
              (event.clientX - rect.left - left) / scale -
              (area.x + area.width / 2) / zoom,
            y:
              (event.clientY - rect.top - top) / scale -
              (area.y + area.height / 2) / zoom,
          });
        }
        drag.current = {
          id: event.pointerId,
          clientX: event.clientX,
          clientY: event.clientY,
          x: editor.viewport.x,
          y: editor.viewport.y,
          scale,
        };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start?.id !== event.pointerId) return;
        editor.viewport.moveTo({
          x: start.x + (event.clientX - start.clientX) / start.scale,
          y: start.y + (event.clientY - start.clientY) / start.scale,
        });
      }}
      onLostPointerCapture={(event) => {
        if (drag.current?.id !== event.pointerId) return;
        stopDrag();
      }}
    >
      <div
        className="absolute cursor-grab rounded-[2px] border-2 border-(--canvas-selected) shadow-[0_0_0_1px_rgb(255_255_255/65%)] active:cursor-grabbing"
        data-navigator-view=""
        style={{
          left: startX,
          top: startY,
          width: Math.max(5, Math.min(width, boxX + boxWidth) - startX),
          height: Math.max(5, Math.min(height, boxY + boxHeight) - startY),
        }}
      />
    </div>
  );
};
