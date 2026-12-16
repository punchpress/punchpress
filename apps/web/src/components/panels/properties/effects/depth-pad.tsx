import { useId, useRef } from "react";
import { usePropertyScrubHistory } from "@/editor-react/use-property-scrub-history";
import { useEffectValue, useUpdateEffect } from "./use-effect-controls";

export const DepthPad = ({ effectId }: { effectId: string }) => {
  const effect = useEffectValue(effectId, (value) => value);
  const update = useUpdateEffect(effectId);
  const history = usePropertyScrubHistory("adjust extrusion");
  const grid = useId();
  const drag = useRef<{
    box: DOMRect;
    frameId: number;
    pending: { x: number; y: number } | null;
    scale: number;
  } | null>(null);
  if (!effect) {
    return null;
  }
  const { x, y, color } = effect;
  const scale =
    drag.current?.scale ||
    Math.max(0.5, Math.abs(x) / 86, Math.abs(y) / 33, Math.hypot(x, y) / 36);
  const flush = () => {
    const active = drag.current;

    if (!active) {
      return;
    }

    if (active.frameId) {
      window.cancelAnimationFrame(active.frameId);
      active.frameId = 0;
    }

    if (active.pending) {
      const next = active.pending;
      active.pending = null;
      update(next);
    }
  };
  const computeDepth = (clientX: number, clientY: number) => {
    const active = drag.current;

    if (!active) {
      return null;
    }

    const { box, scale: dragScale } = active;
    const px = (clientX - box.left) / box.width - 0.5;
    const py = (clientY - box.top) / box.height - 0.5;

    return {
      x: Math.round(px * 232 * dragScale),
      y: Math.round(py * 96 * dragScale),
    };
  };
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = drag.current;

    if (!active) {
      return;
    }

    active.pending = computeDepth(event.clientX, event.clientY);

    if (!active.frameId) {
      active.frameId = window.requestAnimationFrame(flush);
    }
  };
  const finish = () => {
    flush();
    drag.current = null;
    history.onScrubEnd();
  };
  return (
    <div className="mt-1">
      <div
        className="relative cursor-crosshair touch-none overflow-hidden rounded-md bg-(--control-surface)"
        data-testid="depth-pad"
        onPointerCancel={finish}
        onPointerDown={(event) => {
          if (event.button !== 0) {
            return;
          }
          event.currentTarget.setPointerCapture(event.pointerId);
          history.onScrubStart();
          drag.current = {
            box: event.currentTarget.getBoundingClientRect(),
            frameId: 0,
            pending: null,
            scale,
          };
          const initial = computeDepth(event.clientX, event.clientY);
          if (initial) {
            update(initial);
          }
        }}
        onPointerMove={move}
        onPointerUp={finish}
      >
        <svg aria-hidden="true" className="block w-full" viewBox="0 0 232 96">
          <defs>
            <pattern
              height={12}
              id={grid}
              patternUnits="userSpaceOnUse"
              width={12}
              x={116}
              y={48}
            >
              <circle cx={1} cy={1} fill="currentColor" opacity={0.22} r={1} />
            </pattern>
          </defs>
          <rect fill={`url(#${grid})`} height={96} width={232} />
          <path d="M0 48H232 M116 0V96" opacity={0.15} stroke="currentColor" />
          <line
            stroke="currentColor"
            strokeWidth={1.5}
            x1={116}
            x2={116 + x / scale}
            y1={48}
            y2={48 + y / scale}
          />
          <circle cx={116} cy={48} fill="currentColor" r={3} />
          <circle
            cx={116 + x / scale}
            cy={48 + y / scale}
            fill={color}
            r={6}
            stroke="white"
            strokeWidth={2}
          />
        </svg>
      </div>
      <div className="text-muted-foreground mt-1 flex justify-between tabular-nums">
        <span>Drag to set depth</span>
        <span>
          {Math.round(Math.hypot(x, y))} px ·{" "}
          {Math.round((Math.atan2(y, x) * 180) / Math.PI)}°
        </span>
      </div>
    </div>
  );
};
