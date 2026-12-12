"use client";

import { Slider as BaseSliderPrimitive } from "@base-ui/react/slider";
import { forwardRef, type HTMLAttributes, useMemo } from "react";
import { cn } from "@/lib/utils";
import { useRatchet } from "@/sound/interface-audio";
import { getPercent, getSteps } from "./slider-math";

export interface SliderComfortableProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  disabled?: boolean;
  formatValue?: (value: number) => string;
  label?: string;
  max?: number;
  min?: number;
  onChange: (value: number) => void;
  step?: number;
  value: number;
  variant?: "pips" | "scrubber";
}

export const SliderComfortable = forwardRef<
  HTMLDivElement,
  SliderComfortableProps
>(
  (
    {
      className,
      disabled = false,
      formatValue = String,
      label,
      max = 100,
      min = 0,
      onChange,
      step = 1,
      value,
      variant = "pips",
      ...props
    },
    ref
  ) => {
    const percent = getPercent(value, min, max);
    const ratchet = useRatchet();
    const steps = useMemo(
      () => (variant === "pips" ? getSteps(min, max, step) : []),
      [max, min, step, variant]
    );

    return (
      <BaseSliderPrimitive.Root
        className={cn(
          "group/comfortable relative flex min-h-9 w-full min-w-0 touch-none select-none items-center overflow-hidden rounded-lg border border-[var(--control-border)] bg-[var(--control-surface)] px-3 text-foreground text-sm outline-none focus-within:border-[var(--control-border-focus)] hover:border-[var(--control-border-hover)] hover:bg-[var(--control-surface-hover)]",
          variant === "pips" && "gap-3",
          disabled && "pointer-events-none opacity-64",
          className
        )}
        data-slot="slider-comfortable"
        disabled={disabled}
        max={max}
        min={min}
        onValueChange={(nextValue, details) => {
          const next = nextValue[0] ?? value;
          ratchet.move(next - value, details.event);
          onChange(next);
        }}
        onValueCommitted={ratchet.reset}
        ref={ref}
        step={step}
        thumbAlignment="edge"
        value={[value]}
        {...props}
      >
        {label ? (
          <span className="relative z-10 min-w-0 shrink truncate text-muted-foreground text-xs">
            {label}
          </span>
        ) : null}
        <BaseSliderPrimitive.Control
          className="relative flex h-6 min-w-0 flex-1 items-center"
          data-slot="slider-comfortable-control"
        >
          <BaseSliderPrimitive.Track
            className="relative h-full w-full overflow-hidden rounded-full"
            data-slot="slider-comfortable-track"
          >
            <div className="absolute inset-0 rounded-full bg-foreground/7" />
            <BaseSliderPrimitive.Indicator
              className="absolute h-full rounded-full bg-[var(--canvas-selected)]/22"
              data-slot="slider-comfortable-indicator"
            />
            {steps.length > 0 ? (
              <div aria-hidden className="pointer-events-none absolute inset-0">
                {steps.map((left) => (
                  <span
                    className={cn(
                      "absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full",
                      left <= percent
                        ? "bg-[var(--canvas-selected)]"
                        : "bg-foreground/24"
                    )}
                    key={left}
                    style={{ left: `${left}%` }}
                  />
                ))}
              </div>
            ) : null}
          </BaseSliderPrimitive.Track>
          <BaseSliderPrimitive.Thumb
            className="block h-5 w-0.5 shrink-0 rounded-full bg-[var(--canvas-selected)] outline-none transition-transform has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background data-dragging:scale-y-110"
            data-slot="slider-comfortable-thumb"
            index={0}
          />
        </BaseSliderPrimitive.Control>
        <span className="relative z-10 min-w-9 shrink-0 text-right font-medium text-xs tabular-nums">
          {formatValue(value)}
        </span>
      </BaseSliderPrimitive.Root>
    );
  }
);

SliderComfortable.displayName = "SliderComfortable";
