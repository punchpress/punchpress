import { useState } from "react";
import { StudioLayers } from "../studio-layers";

const clamp = (value: number) => Math.min(460, Math.max(244, value));
const key = "punchpress.layersWidth";
export const LayersAside = ({ hidden }: { hidden: boolean }) => {
  const [width, setWidth] = useState(() => {
    try {
      return clamp(Number(localStorage.getItem(key)) || 272);
    } catch {
      return 272;
    }
  });
  const save = (value: number) => {
    setWidth(value);
    try {
      localStorage.setItem(key, String(value));
    } catch {
      return;
    }
  };
  return (
    <aside
      aria-label="Layers"
      className="absolute top-(--pane-top) left-(--pane-inset) z-30 max-h-[calc(100%-var(--pane-top)-var(--pane-bottom))] max-w-[min(46cqw,calc(100cqw-2*var(--pane-inset)))]"
      style={{ width }}
      data-side="left"
      hidden={hidden}
    >
      <StudioLayers />
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize layers"
        aria-valuemin={244}
        aria-valuemax={460}
        aria-valuenow={width}
        tabIndex={0}
        className="hover:bg-info/25 focus-visible:bg-info/25 absolute inset-y-1 -end-1 w-2 cursor-ew-resize touch-none rounded-full"
        onDoubleClick={() => save(272)}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            event.stopPropagation();
            save(clamp(width + (event.key === "ArrowRight" ? 12 : -12)));
          }
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          event.preventDefault();
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            setWidth(
              clamp(
                event.clientX -
                  (event.currentTarget.parentElement?.getBoundingClientRect()
                    .left ?? 0)
              )
            );
        }}
        onPointerUp={() => save(width)}
      />
    </aside>
  );
};
