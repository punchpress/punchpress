import { type RefObject, useCallback, useRef } from "react";
import type { PerformanceFrameSample } from "../../performance/performance-controller";
import {
  getThumbLeftPercent,
  MINIMAP_HEIGHT,
  type ScrollIndicatorState,
  SLOW_FRAME_THRESHOLD_MS,
} from "./performance-frame-strip-math";

export const PerformanceFrameMinimap = ({
  chartMaxMs,
  chartScrollId,
  chartScrollRef,
  frames,
  scrollIndicator,
  updateScrollIndicator,
}: {
  chartMaxMs: number;
  chartScrollId: string;
  chartScrollRef: RefObject<HTMLDivElement | null>;
  frames: PerformanceFrameSample[];
  scrollIndicator: ScrollIndicatorState;
  updateScrollIndicator: () => void;
}) => {
  const minimapRef = useRef<HTMLDivElement | null>(null);
  const minimapDragOffsetRatioRef = useRef<number | null>(null);
  const frameCount = frames.length;

  const updateScrollFromMinimap = useCallback(
    (clientX: number, mode: "center" | "drag") => {
      const chartScroll = chartScrollRef.current;
      const minimap = minimapRef.current;

      if (!(chartScroll && minimap)) {
        return;
      }

      const scrollableWidth = chartScroll.scrollWidth - chartScroll.clientWidth;

      if (scrollableWidth <= 1) {
        return;
      }

      const bounds = minimap.getBoundingClientRect();
      const pointerRatio = Math.max(
        0,
        Math.min(1, (clientX - bounds.left) / bounds.width)
      );
      const viewportRatio = scrollIndicator.widthPercent / 100;
      const dragOffsetRatio = minimapDragOffsetRatioRef.current ?? 0;
      const nextThumbLeftRatio = Math.max(
        0,
        Math.min(
          1 - viewportRatio,
          mode === "center"
            ? pointerRatio - viewportRatio / 2
            : pointerRatio - dragOffsetRatio
        )
      );
      const nextScrollRatio =
        viewportRatio >= 1 ? 0 : nextThumbLeftRatio / (1 - viewportRatio);

      chartScroll.scrollLeft = nextScrollRatio * scrollableWidth;
      updateScrollIndicator();
    },
    [chartScrollRef, scrollIndicator.widthPercent, updateScrollIndicator]
  );

  if (!scrollIndicator.visible) {
    return null;
  }

  return (
    <div
      aria-controls={chartScrollId}
      aria-label="Scroll performance frames"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={Math.round(scrollIndicator.leftPercent)}
      className="bg-muted absolute right-2 bottom-1 left-2 cursor-grab overflow-hidden rounded active:cursor-grabbing"
      onKeyDown={(event) => {
        const chartScroll = chartScrollRef.current;

        if (!chartScroll) {
          return;
        }

        const scrollableWidth =
          chartScroll.scrollWidth - chartScroll.clientWidth;

        if (scrollableWidth <= 1) {
          return;
        }

        if (event.key === "ArrowLeft") {
          event.preventDefault();
          chartScroll.scrollLeft -= chartScroll.clientWidth * 0.25;
          updateScrollIndicator();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          chartScroll.scrollLeft += chartScroll.clientWidth * 0.25;
          updateScrollIndicator();
        } else if (event.key === "Home") {
          event.preventDefault();
          chartScroll.scrollLeft = 0;
          updateScrollIndicator();
        } else if (event.key === "End") {
          event.preventDefault();
          chartScroll.scrollLeft = scrollableWidth;
          updateScrollIndicator();
        }
      }}
      onPointerCancel={() => {
        minimapDragOffsetRatioRef.current = null;
      }}
      onPointerDown={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const pointerRatio = Math.max(
          0,
          Math.min(1, (event.clientX - bounds.left) / bounds.width)
        );
        const viewportRatio = scrollIndicator.widthPercent / 100;
        const thumbTrackLeftRatio =
          (scrollIndicator.leftPercent / 100) * (1 - viewportRatio);
        const thumbTrackRightRatio = thumbTrackLeftRatio + viewportRatio;
        const isInsideThumb =
          pointerRatio >= thumbTrackLeftRatio &&
          pointerRatio <= thumbTrackRightRatio;

        minimapDragOffsetRatioRef.current = isInsideThumb
          ? pointerRatio - thumbTrackLeftRatio
          : scrollIndicator.widthPercent / 200;
        event.currentTarget.setPointerCapture(event.pointerId);
        updateScrollFromMinimap(
          event.clientX,
          isInsideThumb ? "drag" : "center"
        );
      }}
      onPointerMove={(event) => {
        if (minimapDragOffsetRatioRef.current === null) {
          return;
        }

        updateScrollFromMinimap(event.clientX, "drag");
      }}
      onPointerUp={(event) => {
        minimapDragOffsetRatioRef.current = null;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      ref={minimapRef}
      role="scrollbar"
      style={{ height: MINIMAP_HEIGHT }}
      tabIndex={0}
    >
      {frames.map((frame, index) => {
        const height = Math.max(
          2,
          Math.sqrt(Math.min(1, frame.durationMs / chartMaxMs)) * MINIMAP_HEIGHT
        );
        const isSlow = frame.durationMs > SLOW_FRAME_THRESHOLD_MS;

        return (
          <div
            className="absolute bottom-0 rounded-[1px]"
            key={frame.id}
            style={{
              backgroundColor: isSlow ? "#ef4444" : "#9ca3af",
              height,
              left: `${(index / frameCount) * 100}%`,
              opacity: isSlow ? 0.65 : 0.7,
              width: `${100 / frameCount}%`,
            }}
          />
        );
      })}
      <div className="pointer-events-none absolute inset-x-[2px] top-[2px] bottom-[2px]">
        <div
          className="border-foreground/35 bg-background/55 absolute top-0 bottom-0 rounded border"
          style={{
            left: `${getThumbLeftPercent(scrollIndicator)}%`,
            width: `${scrollIndicator.widthPercent}%`,
          }}
        />
      </div>
    </div>
  );
};
