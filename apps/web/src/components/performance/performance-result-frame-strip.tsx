import {
  memo,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  PerformanceBenchmarkResult,
  PerformanceFrameSample,
} from "../../performance/performance-controller";
import {
  PerformanceFrameBars,
  PerformanceHudStatCell,
} from "./performance-frame-bars";
import { PerformanceFrameMinimap } from "./performance-frame-minimap";
import {
  CHART_HEIGHT,
  CHART_SCROLL_HEIGHT,
  CHART_TOP_INSET,
  FRAME_SLOT_WIDTH,
  type FrameTooltipState,
  formatFrameMs,
  getChartMaxMs,
  getFrameTimingColor,
  getInitialPerformanceFrame,
  positionFloatingTooltip,
  type ScrollIndicatorState,
  SLOW_FRAME_THRESHOLD_MS,
} from "./performance-frame-strip-math";

const PerformanceResultFrameStripComponent = ({
  children,
  onFrameHover,
  onFrameSelect,
  result,
  scrollFrameId,
  selectedFrameId,
}: {
  children?: ReactNode;
  onFrameHover?: (frame: PerformanceFrameSample | null) => void;
  onFrameSelect?: (frame: PerformanceFrameSample) => void;
  result: PerformanceBenchmarkResult | null;
  scrollFrameId?: number | null;
  selectedFrameId: number | null;
}) => {
  const chartScrollId = useId();
  const chartScrollRef = useRef<HTMLDivElement | null>(null);
  const frameTooltipRef = useRef<HTMLDivElement | null>(null);
  const [frameTooltip, setFrameTooltip] = useState<FrameTooltipState | null>(
    null
  );
  const [scrollIndicator, setScrollIndicator] = useState<ScrollIndicatorState>({
    leftPercent: 0,
    visible: false,
    widthPercent: 100,
  });
  const frames = result?.frames || [];
  const frameCount = frames.length;
  const chartMaxMs = useMemo(() => getChartMaxMs(frames), [frames]);
  const summary = result?.summary;
  const chartWidth = Math.max(
    FRAME_SLOT_WIDTH,
    frames.length * FRAME_SLOT_WIDTH
  );
  const thresholdLineBottom =
    (SLOW_FRAME_THRESHOLD_MS / chartMaxMs) * (CHART_HEIGHT - CHART_TOP_INSET);
  const thresholdLabelTop =
    CHART_TOP_INSET + CHART_HEIGHT - thresholdLineBottom - 14;
  const selectedFrame = frames.find((frame) => frame.id === selectedFrameId);
  const scrollFrame = frames.find((frame) => frame.id === scrollFrameId);
  const headlineMs =
    selectedFrame?.durationMs ??
    summary?.p95FrameMs ??
    summary?.averageFrameMs ??
    0;

  const updateScrollIndicator = useCallback(() => {
    const chartScroll = chartScrollRef.current;

    if (!chartScroll) {
      return;
    }

    const scrollableWidth = chartScroll.scrollWidth - chartScroll.clientWidth;

    if (scrollableWidth <= 1) {
      setScrollIndicator({
        leftPercent: 0,
        visible: false,
        widthPercent: 100,
      });
      return;
    }

    setScrollIndicator({
      leftPercent: (chartScroll.scrollLeft / scrollableWidth) * 100,
      visible: true,
      widthPercent: (chartScroll.clientWidth / chartScroll.scrollWidth) * 100,
    });
  }, []);

  const positionFrameTooltip = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      positionFloatingTooltip(
        frameTooltipRef.current,
        event.clientX,
        event.clientY
      );
    },
    []
  );

  const handleFramePointerEnter = useCallback(
    (
      frame: PerformanceFrameSample,
      index: number,
      clientX: number,
      clientY: number
    ) => {
      setFrameTooltip({
        durationMs: frame.durationMs,
        label: `Frame #${index + 1}`,
      });
      window.requestAnimationFrame(() => {
        positionFloatingTooltip(frameTooltipRef.current, clientX, clientY);
      });
    },
    []
  );

  const handleFramePointerLeave = useCallback(() => {
    setFrameTooltip(null);
  }, []);

  const chartScrollRefCallback = useCallback(
    (chartScroll: HTMLDivElement | null) => {
      chartScrollRef.current = chartScroll;

      if (!chartScroll) {
        return;
      }

      const selectedIndex = scrollFrame ? frames.indexOf(scrollFrame) : -1;

      if (selectedIndex >= 0) {
        const selectedX = selectedIndex * FRAME_SLOT_WIDTH;
        chartScroll.scrollLeft = Math.max(
          0,
          selectedX - chartScroll.clientWidth * 0.75
        );
      }

      updateScrollIndicator();
      const resizeObserver = new ResizeObserver(updateScrollIndicator);
      resizeObserver.observe(chartScroll);

      return () => {
        resizeObserver.disconnect();
      };
    },
    [frames, scrollFrame, updateScrollIndicator]
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="divide-border flex min-w-0 items-stretch divide-x border-b border-black/7 dark:border-white/7">
        <div className="flex items-center gap-4 px-4 py-2.5">
          <PerformanceHudStatCell
            label="FPS"
            value={Math.round(summary?.fps || 0)}
          />
          <PerformanceHudStatCell
            color={getFrameTimingColor(summary?.p50FrameMs || 0)}
            label="P50"
            value={formatFrameMs(summary?.p50FrameMs || 0)}
          />
          <PerformanceHudStatCell
            color={getFrameTimingColor(summary?.p95FrameMs || 0)}
            label="P95"
            value={formatFrameMs(summary?.p95FrameMs || 0)}
          />
          <PerformanceHudStatCell
            label="Slow"
            value={summary?.slowFrameCount || 0}
          />
        </div>

        <div className="flex items-center gap-4 px-4 py-2.5">
          <PerformanceHudStatCell label="Frames" value={frameCount} />
          <PerformanceHudStatCell
            label="Selected"
            value={
              selectedFrame ? `#${frames.indexOf(selectedFrame) + 1}` : "-"
            }
          />
        </div>

        <div className="flex items-center px-4 py-2.5">
          <span
            className="text-xl font-semibold tracking-tight tabular-nums"
            style={{ color: getFrameTimingColor(headlineMs) }}
          >
            {formatFrameMs(headlineMs)}
          </span>
          <span className="text-muted-foreground ml-1.5 text-[11px]">
            / 8ms
          </span>
        </div>
        {children ? children : null}
      </div>

      <div>
        <div className="relative h-[120px] w-full px-2 pt-2">
          <span className="text-muted-foreground pointer-events-none absolute top-1 left-2 text-[10px] tabular-nums">
            {formatFrameMs(chartMaxMs)}
          </span>
          <span
            className="text-muted-foreground pointer-events-none absolute left-2 text-[10px] tabular-nums"
            style={{ top: thresholdLabelTop }}
          >
            16.7ms
          </span>
          <div
            className="relative w-full overflow-x-auto overflow-y-hidden pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            id={chartScrollId}
            onPointerLeave={() => {
              onFrameHover?.(null);
              setFrameTooltip(null);
            }}
            onScroll={updateScrollIndicator}
            ref={chartScrollRefCallback}
            style={{ height: CHART_SCROLL_HEIGHT }}
          >
            <div
              className="relative"
              style={{
                height: CHART_HEIGHT,
                width: frames.length > 0 ? chartWidth : "100%",
              }}
            >
              <div
                className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-red-500/30 dark:border-red-500/20"
                style={{ bottom: thresholdLineBottom }}
              />
              <PerformanceFrameBars
                chartMaxMs={chartMaxMs}
                frames={frames}
                onFrameHover={onFrameHover}
                onFramePointerEnter={handleFramePointerEnter}
                onFramePointerLeave={handleFramePointerLeave}
                onFramePointerMove={positionFrameTooltip}
                onFrameSelect={onFrameSelect}
                selectedFrameId={selectedFrameId}
              />
            </div>
          </div>
          <PerformanceFrameMinimap
            chartMaxMs={chartMaxMs}
            chartScrollId={chartScrollId}
            chartScrollRef={chartScrollRef}
            frames={frames}
            scrollIndicator={scrollIndicator}
            updateScrollIndicator={updateScrollIndicator}
          />
        </div>
      </div>
      {frameTooltip ? (
        <div
          className="bg-popover text-popover-foreground pointer-events-none fixed top-0 left-0 z-50 flex items-center rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md/5"
          ref={frameTooltipRef}
        >
          <span>{frameTooltip.label}</span>
          <span className="border-border text-muted-foreground ml-2 border-l pl-2 font-mono tabular-nums">
            {formatFrameMs(frameTooltip.durationMs)}
          </span>
        </div>
      ) : null}
    </div>
  );
};

export const PerformanceResultFrameStrip = memo(
  PerformanceResultFrameStripComponent
);

export { getInitialPerformanceFrame };
