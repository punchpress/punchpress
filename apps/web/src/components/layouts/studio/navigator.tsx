import { type ReactNode, useRef } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";
import { useFitArea } from "@/editor-react/use-fit-area";
import { useNavigationAnnouncement } from "@/editor-react/use-navigation-announcement";
import { useTargetEvent } from "@/platform/use-target-event";
import { useStudioPanels } from "./studio-panels";

const width = 176;
const height = 112;
const padding = 0.08;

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
  const selected = new Set(useEditorValue((e) => e.selection.ids));
  const ids = editor.nodes
    .getChildIds()
    .filter((id) => editor.nodes.isEffectivelyVisible(id));
  const bounds = editor.selection.getBounds(ids);
  if (!bounds) return null;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const scale = Math.min(width / w, height / h) / (1 + 2 * padding);
  const left = width / 2 - ((bounds.minX + bounds.maxX) * scale) / 2;
  const top = height / 2 - ((bounds.minY + bounds.maxY) * scale) / 2;

  const item = (id: string, offsetX = left, offsetY = top): ReactNode => {
    const box = editor.nodes.getWorldBounds(id);
    if (!box) return null;
    const frame = editor.nodes.get(id)?.type === "artboard";
    const rect = {
      x: offsetX + box.minX * scale,
      y: offsetY + box.minY * scale,
      width: Math.max(1, box.width * scale),
      height: Math.max(1, box.height * scale),
    };
    const shape = (
      <rect
        key={id}
        {...rect}
        rx={Math.min(2, rect.width / 4)}
        className="navigator-item"
        data-frame={frame || undefined}
        data-selected={selected.has(id) || undefined}
      />
    );
    if (!frame) return shape;
    return (
      <g key={id}>
        {shape}
        <svg {...rect} overflow="hidden">
          {editor.nodes
            .getChildIds(id)
            .map((child) =>
              editor.nodes.isEffectivelyVisible(child)
                ? item(child, -box.minX * scale, -box.minY * scale)
                : null
            )}
        </svg>
      </g>
    );
  };

  return (
    <div
      className="navigator-map pointer-events-auto relative overflow-hidden select-none"
      style={{ width, height }}
    >
      <svg aria-hidden="true" width={width} height={height}>
        {ids.map((id) => item(id))}
      </svg>
      <ViewBox scale={scale} left={left} top={top} />
    </div>
  );
};

const ViewBox = ({
  scale,
  left,
  top,
}: {
  scale: number;
  left: number;
  top: number;
}) => {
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
  const startX = Math.max(1, Math.min(width - 6, boxX));
  const startY = Math.max(1, Math.min(height - 6, boxY));
  return (
    <svg
      width={width}
      height={height}
      aria-label="Canvas overview"
      role="img"
      className="absolute inset-0 cursor-pointer touch-none"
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
      <rect
        className="cursor-grab active:cursor-grabbing"
        data-navigator-view=""
        rx={3}
        x={startX}
        y={startY}
        width={Math.max(5, Math.min(width - 1, boxX + boxWidth) - startX)}
        height={Math.max(5, Math.min(height - 1, boxY + boxHeight) - startY)}
      />
    </svg>
  );
};
