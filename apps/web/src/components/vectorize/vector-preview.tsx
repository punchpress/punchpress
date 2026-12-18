import { useRef, useState } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons/editing";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/components/icons/navigation";
import { Button } from "@/components/ui/button";
import { useElementSize } from "@/platform/use-element-size";
import { useBlobUrl } from "@/platform/use-export-preview";
import { Segments } from "./segments";

const views = { original: "Original", split: "Split", vector: "Vector" };
const initial = { zoom: 1, x: 0, y: 0 };
const bound = (offset: number, overflow: number) => {
  const limit = Math.max(0, overflow / 2);
  return Math.max(-limit, Math.min(offset, limit));
};

export const VectorPreview = ({
  original,
  svg,
  ratio,
}: {
  original?: Blob;
  svg?: Blob;
  ratio: number;
}) => {
  const [view, setView] = useState<keyof typeof views>("vector");
  const [split, setSplit] = useState(50);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const size = useElementSize(host);
  const [camera, setCamera] = useState(initial);
  const { zoom } = camera;
  const drag = useRef({ x: 0, y: 0 });
  const before = useBlobUrl(original);
  const after = useBlobUrl(svg);
  const divider = view === "split" && after;
  const width = Math.min(size.width, size.height * ratio) * zoom;
  const height = width / ratio;
  const x = bound(camera.x, width - size.width);
  const y = bound(camera.y, height - size.height);
  const frame = {
    backgroundSize: "16px 16px",
    width,
    height,
    left: (size.width - width) / 2 + x,
    top: (size.height - height) / 2 + y,
  };
  const scale = (factor: number) =>
    setCamera({ zoom: zoom * factor, x: x * factor, y: y * factor });

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-2">
      <div
        className="bg-muted/50 relative h-[min(32dvh,260px)] min-h-0 w-full overflow-hidden rounded-(--surface-radius) select-none sm:h-auto sm:flex-1"
        ref={setHost}
      >
        {before && (view !== "vector" || !svg) && (
          <div
            className="absolute inset-0"
            style={{
              clipPath: divider ? `inset(0 ${100 - split}% 0 0)` : undefined,
            }}
          >
            <img
              alt="Original"
              className="export-checkerboard pointer-events-none absolute max-w-none"
              src={before}
              style={frame}
            />
          </div>
        )}
        {after && view !== "original" && (
          <div
            className="absolute inset-0"
            style={{ clipPath: divider ? `inset(0 0 0 ${split}%)` : undefined }}
          >
            <img
              alt="Vector preview"
              className="export-checkerboard pointer-events-none absolute max-w-none"
              src={after}
              style={frame}
            />
          </div>
        )}
        {zoom > 1 && (
          <div
            aria-label="Pan preview"
            className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
            role="img"
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { x: event.clientX - x, y: event.clientY - y };
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                setCamera({
                  zoom,
                  x: event.clientX - drag.current.x,
                  y: event.clientY - drag.current.y,
                });
              }
            }}
          />
        )}
        {divider && (
          <>
            <input
              aria-label="Compare original and vector"
              className="peer absolute inset-0 m-0 size-full cursor-ew-resize appearance-none opacity-0 data-zoomed:pointer-events-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-[100vh] [&::-moz-range-thumb]:w-5 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-[100vh] [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none"
              data-zoomed={zoom > 1 || undefined}
              type="range"
              value={split}
              onChange={(event) => setSplit(event.currentTarget.valueAsNumber)}
            />
            <div
              className="peer-focus-visible:[&>span]:ring-ring pointer-events-none absolute inset-y-0 flex w-px items-center justify-center bg-white shadow-[0_0_2px_black] peer-focus-visible:[&>span]:ring-2"
              style={{ left: `${split}%` }}
            >
              <span className="bg-popover flex h-6 shrink-0 items-center rounded-full px-0.5 shadow">
                <ChevronLeftIcon size={12} />
                <ChevronRightIcon size={12} />
              </span>
            </div>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        {svg ? (
          <Segments
            label="Preview"
            choices={views}
            value={view}
            onChange={setView}
          />
        ) : (
          <span className="text-muted-foreground px-1">Original image</span>
        )}
        <div className="flex items-center gap-0.5">
          <Button
            aria-label="Zoom out"
            size="icon-field"
            variant="ghost"
            disabled={zoom === 1}
            onClick={() => scale(0.5)}
          >
            <MinusIcon />
          </Button>
          <Button
            aria-label="Fit preview"
            className="min-w-10 tabular-nums"
            size="field"
            variant="ghost"
            title="Fit preview"
            onClick={() => setCamera(initial)}
          >
            {zoom === 1 ? "Fit" : `${zoom}×`}
          </Button>
          <Button
            aria-label="Zoom in"
            size="icon-field"
            variant="ghost"
            disabled={zoom >= 16}
            onClick={() => scale(2)}
          >
            <PlusIcon />
          </Button>
        </div>
      </div>
    </div>
  );
};
