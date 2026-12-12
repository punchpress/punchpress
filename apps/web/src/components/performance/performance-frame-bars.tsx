import type { PointerEvent } from "react";
import type { PerformanceFrameSample } from "../../performance/performance-controller";
import {
  CHART_HEIGHT,
  FRAME_BAR_WIDTH,
  FRAME_SLOT_WIDTH,
  formatFrameMs,
  getFrameBarHeight,
  getFrameOpacity,
  SLOW_FRAME_THRESHOLD_MS,
} from "./performance-frame-strip-math";

export const PerformanceFrameBars = ({
  chartMaxMs,
  frames,
  onFrameHover,
  onFramePointerEnter,
  onFramePointerLeave,
  onFramePointerMove,
  onFrameSelect,
  selectedFrameId,
}: {
  chartMaxMs: number;
  frames: PerformanceFrameSample[];
  onFrameHover?: (frame: PerformanceFrameSample | null) => void;
  onFramePointerEnter: (
    frame: PerformanceFrameSample,
    index: number,
    clientX: number,
    clientY: number
  ) => void;
  onFramePointerLeave: () => void;
  onFramePointerMove: (event: PointerEvent<HTMLElement>) => void;
  onFrameSelect?: (frame: PerformanceFrameSample) => void;
  selectedFrameId: number | null;
}) => {
  if (frames.length === 0) {
    return null;
  }

  return (
    <>
      {frames.map((frame, index) => {
        const height = getFrameBarHeight(frame.durationMs, chartMaxMs);
        const isSelected = frame.id === selectedFrameId;
        const isSlow = frame.durationMs > SLOW_FRAME_THRESHOLD_MS;

        return (
          <button
            aria-label={`Frame ${index + 1}: ${formatFrameMs(frame.durationMs)}`}
            className="group absolute bottom-0"
            key={frame.id}
            onClick={() => onFrameSelect?.(frame)}
            onPointerEnter={(event) => {
              onFrameHover?.(frame);
              onFramePointerEnter(frame, index, event.clientX, event.clientY);
            }}
            onPointerLeave={onFramePointerLeave}
            onPointerMove={onFramePointerMove}
            style={{
              height: CHART_HEIGHT,
              left: index * FRAME_SLOT_WIDTH,
              width: FRAME_SLOT_WIDTH,
            }}
            type="button"
          >
            <span
              className="group-hover:outline-foreground/45 absolute bottom-0 rounded-[1px] group-hover:outline group-hover:outline-1"
              style={{
                backgroundColor: isSlow ? "#ef4444" : "#9ca3af",
                height,
                left: 0,
                opacity: getFrameOpacity({ isSelected, isSlow }),
                outline: isSelected ? "1px solid var(--foreground)" : "none",
                width: FRAME_BAR_WIDTH,
              }}
            />
          </button>
        );
      })}
    </>
  );
};

export const PerformanceHudStatCell = ({
  color,
  label,
  value,
}: {
  color?: string;
  label: string;
  value: number | string;
}) => {
  return (
    <div className="flex flex-col">
      <span className="text-foreground/35 text-[12px] font-semibold tracking-[-0.01em]">
        {label}
      </span>
      <span
        className="text-sm leading-tight font-medium tabular-nums"
        style={color ? { color } : undefined}
      >
        {value}
      </span>
    </div>
  );
};
