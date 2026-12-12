import {
  type PointerEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon } from "@/components/icons/icon";
import { ChartIcon } from "@/components/icons/system";
import { cn } from "@/lib/utils";
import type { PerformanceFlameSpan } from "../../performance/performance-controller";
import {
  CHART_PADDING_Y,
  formatFlameMs,
  getFlameModel,
  getSpanColor,
  getSpanTextColor,
  ROW_GAP,
  ROW_HEIGHT,
} from "./performance-flame-model";
import { positionFloatingTooltip } from "./performance-frame-strip-math";

interface PerformanceFlameChartProps {
  className?: string;
  frameDurationMs?: number | null;
  height?: number;
  spans: PerformanceFlameSpan[];
}

interface CursorTooltipState {
  durationMs: number;
  label: string;
}

export const PerformanceFlameChart = ({
  className,
  frameDurationMs = null,
  height = 280,
  spans,
}: PerformanceFlameChartProps) => {
  const cursorTooltipRef = useRef<HTMLDivElement | null>(null);
  const [cursorTooltip, setCursorTooltip] = useState<CursorTooltipState | null>(
    null
  );
  const flameModel = useMemo(() => {
    return spans.length > 0 ? getFlameModel(spans, frameDurationMs) : null;
  }, [frameDurationMs, spans]);
  const contentHeight = flameModel
    ? Math.max(
        height,
        (flameModel.maxDepth + 1) * (ROW_HEIGHT + ROW_GAP) + CHART_PADDING_Y * 2
      )
    : height;
  const positionCursorTooltip = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      positionFloatingTooltip(
        cursorTooltipRef.current,
        event.clientX,
        event.clientY
      );
    },
    []
  );

  return (
    <div
      className={cn(
        "border-border bg-background text-card-foreground overflow-hidden rounded-md border",
        className
      )}
    >
      <div className="bg-background overflow-auto" style={{ height }}>
        <div
          className="min-w-[860px] p-2"
          style={{
            backgroundImage:
              "linear-gradient(to bottom, color-mix(in srgb, var(--border) 18%, transparent) 1px, transparent 1px), linear-gradient(to right, color-mix(in srgb, var(--border) 12%, transparent) 1px, transparent 1px)",
            backgroundSize: `${ROW_HEIGHT + ROW_GAP}px ${ROW_HEIGHT + ROW_GAP}px, 64px 64px`,
            height: contentHeight,
          }}
        >
          <div className="relative h-full min-w-[844px]">
            {flameModel ? (
              flameModel.visibleSpans.map((span, index) => {
                const left =
                  ((span.startMs - flameModel.startMs) /
                    flameModel.durationMs) *
                  100;
                const width = Math.max(
                  1.2,
                  (span.durationMs / flameModel.durationMs) * 100
                );
                const top =
                  span.depth * (ROW_HEIGHT + ROW_GAP) + CHART_PADDING_Y;

                return (
                  <div
                    className="border-foreground/10 absolute overflow-hidden rounded-[3px] border px-2 text-center text-[11px] leading-[24px] font-medium shadow-[inset_0_1px_rgb(255_255_255/0.22)]"
                    key={`${span.label}-${span.startMs}-${span.depth}-${index}`}
                    onPointerEnter={(event) => {
                      const { clientX, clientY } = event;

                      setCursorTooltip({
                        durationMs: span.durationMs,
                        label: span.label,
                      });
                      window.requestAnimationFrame(() => {
                        positionFloatingTooltip(
                          cursorTooltipRef.current,
                          clientX,
                          clientY
                        );
                      });
                    }}
                    onPointerLeave={() => {
                      setCursorTooltip(null);
                    }}
                    onPointerMove={positionCursorTooltip}
                    style={{
                      backgroundColor: span.color || getSpanColor(span.label),
                      color: span.textColor || getSpanTextColor(span.label),
                      height: ROW_HEIGHT,
                      left: `${left}%`,
                      minWidth: 18,
                      top,
                      width: `calc(${width}% - 1px)`,
                    }}
                  >
                    <span className="block truncate">
                      {span.label} ({formatFlameMs(span.durationMs)})
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="flex h-full items-center justify-center">
                <div className="flex flex-col items-center gap-3 text-center">
                  <Icon
                    className="text-muted-foreground/55"
                    color="currentColor"
                    icon={ChartIcon}
                    size={52}
                    strokeWidth={1.5}
                  />
                  <div className="space-y-1">
                    <div className="text-foreground text-sm font-medium">
                      No flame spans yet
                    </div>
                    <div className="text-muted-foreground text-[12px]">
                      Run a benchmark to capture frame-level work.
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {cursorTooltip ? (
        <div
          className="bg-popover text-popover-foreground pointer-events-none fixed top-0 left-0 z-50 flex items-center rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md/5"
          ref={cursorTooltipRef}
        >
          <span>{cursorTooltip.label}</span>
          <span className="border-border text-muted-foreground ml-2 border-l pl-2 font-mono tabular-nums">
            {formatFlameMs(cursorTooltip.durationMs)}
          </span>
        </div>
      ) : null}
    </div>
  );
};
