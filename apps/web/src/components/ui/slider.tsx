"use client";

import { Slider as BaseSliderPrimitive } from "@base-ui/react/slider";
import {
  type CSSProperties,
  forwardRef,
  type HTMLAttributes,
  useMemo,
} from "react";
import { cn } from "@/lib/utils";
import { useRatchet } from "@/sound/interface-audio";
import {
  SliderComfortable,
  type SliderComfortableProps,
} from "./slider-comfortable";
import {
  getPercent,
  getSteps,
  normalizeSliderValue,
  type SliderValue as SliderValueProp,
  toArrayValue,
  type ValuePosition,
} from "./slider-math";

type SliderValue = SliderValueProp;

interface SliderProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  "data-slider-label"?: string;
  disabled?: boolean;
  fillClassName?: string;
  fillStyle?: CSSProperties;
  formatValue?: (value: number) => string;
  hideFill?: boolean;
  label?: string;
  max?: number;
  min?: number;
  onChange: (value: SliderValue) => void;
  showSteps?: boolean;
  showValue?: boolean;
  step?: number;
  thumbBorderColor?: string;
  thumbColor?: string;
  trackClassName?: string;
  trackStyle?: CSSProperties;
  value: SliderValue;
  valuePosition?: ValuePosition;
}

const SliderPrimitive = BaseSliderPrimitive;

const Slider = forwardRef<HTMLDivElement, SliderProps>(
  (
    {
      className,
      disabled = false,
      fillClassName,
      fillStyle,
      formatValue = String,
      hideFill = false,
      label,
      max = 100,
      min = 0,
      onChange,
      showSteps = false,
      showValue = true,
      step = 1,
      thumbBorderColor,
      thumbColor,
      trackClassName,
      trackStyle,
      value,
      valuePosition = "left",
      ...props
    },
    ref
  ) => {
    const {
      "aria-label": ariaLabel,
      "data-slider-label": dataSliderLabel,
      ...rootProps
    } = props;
    const values = toArrayValue(value);
    const ratchet = useRatchet();
    const steps = useMemo(
      () => (showSteps ? getSteps(min, max, step) : []),
      [max, min, showSteps, step]
    );
    const displayValue = values.map(formatValue).join(" - ");
    const hasInlineValue = showValue && valuePosition !== "tooltip";
    const thumbKeys = values.length > 1 ? ["min", "max"] : ["single"];

    const control = (
      <BaseSliderPrimitive.Root
        className="group/slider relative w-full min-w-0 touch-none select-none"
        disabled={disabled}
        max={max}
        min={min}
        onValueChange={(nextValue, details) => {
          const index = nextValue.findIndex((v, i) => v !== values[i]);
          if (index !== -1) {
            ratchet.move(nextValue[index] - values[index], details.event);
          }
          onChange(normalizeSliderValue(nextValue));
        }}
        onValueCommitted={ratchet.reset}
        ref={ref}
        step={step}
        thumbAlignment="edge"
        value={values}
        {...rootProps}
      >
        <BaseSliderPrimitive.Control
          className="relative flex min-h-5 items-center"
          data-slot="slider-control"
        >
          <BaseSliderPrimitive.Track
            className={cn(
              "relative h-5 w-full grow overflow-hidden rounded-full border border-border bg-muted shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.22)]",
              trackClassName
            )}
            data-slot="slider-track"
            style={trackStyle}
          >
            {hideFill ? null : (
              <BaseSliderPrimitive.Indicator
                className={cn(
                  "h-full max-h-full rounded-full bg-[var(--canvas-selected)]",
                  fillClassName
                )}
                data-slot="slider-indicator"
                style={fillStyle}
              />
            )}
            {steps.length > 0 ? (
              <div aria-hidden className="pointer-events-none absolute inset-0">
                {steps.map((left) => (
                  <span
                    className="absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/24"
                    key={left}
                    style={{ left: `${left}%` }}
                  />
                ))}
              </div>
            ) : null}
          </BaseSliderPrimitive.Track>
          {values.map((_, index) => (
            <BaseSliderPrimitive.Thumb
              className="block size-4 shrink-0 rounded-full border-2 border-white bg-white shadow-[0_0_0_1px_rgb(0_0_0_/_0.32)] outline-none transition-transform has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background data-dragging:scale-110"
              data-slider-label={dataSliderLabel}
              data-slot="slider-thumb"
              index={index}
              key={thumbKeys[index]}
              style={{
                backgroundColor: thumbColor,
                borderColor: thumbBorderColor,
              }}
            />
          ))}
        </BaseSliderPrimitive.Control>
        {ariaLabel && values.length === 1 ? (
          <input
            aria-label={ariaLabel}
            className="absolute inset-0 z-10 m-0 h-full w-full cursor-default appearance-none bg-transparent opacity-0"
            data-slider-label={dataSliderLabel}
            max={max}
            min={min}
            onChange={(event) => {
              const next = event.currentTarget.valueAsNumber;
              ratchet.move(
                next - values[0],
                (getPercent(next, min, max) * event.currentTarget.clientWidth) /
                  100
              );
              onChange(next);
            }}
            onPointerDown={ratchet.reset}
            step={step}
            type="range"
            value={values[0]}
          />
        ) : null}
      </BaseSliderPrimitive.Root>
    );

    let positionedControl = control;
    if (valuePosition === "top") {
      positionedControl = (
        <div className="flex w-full min-w-0 flex-col gap-1.5">
          {hasInlineValue ? (
            <SliderValueText label={label} value={displayValue} />
          ) : null}
          {control}
        </div>
      );
    } else if (valuePosition === "bottom") {
      positionedControl = (
        <div className="flex w-full min-w-0 flex-col gap-1.5">
          {control}
          {hasInlineValue ? (
            <SliderValueText label={label} value={displayValue} />
          ) : null}
        </div>
      );
    }

    return (
      <div
        className={cn(
          "flex w-full min-w-0 items-center gap-2 text-xs",
          disabled && "pointer-events-none opacity-64",
          className
        )}
        data-slot="slider"
      >
        {hasInlineValue && valuePosition === "left" ? (
          <SliderValueText label={label} value={displayValue} />
        ) : null}
        {positionedControl}
        {hasInlineValue && valuePosition === "right" ? (
          <SliderValueText label={label} value={displayValue} />
        ) : null}
      </div>
    );
  }
);

Slider.displayName = "Slider";

function SliderValue({
  className = "",
  ...props
}: BaseSliderPrimitive.Value.Props) {
  return (
    <BaseSliderPrimitive.Value
      className={cn("flex justify-end text-sm", className)}
      data-slot="slider-value"
      {...props}
    />
  );
}

function SliderValueText({ label, value }: { label?: string; value: string }) {
  return (
    <span className="min-w-10 shrink-0 text-muted-foreground tabular-nums">
      {label ? `${label}: ` : null}
      {value}
    </span>
  );
}

export {
  Slider,
  SliderComfortable,
  SliderPrimitive,
  SliderValue,
  type SliderComfortableProps,
  type SliderProps,
  type ValuePosition,
};
