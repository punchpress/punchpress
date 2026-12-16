"use client";

import { clamp, format, toNumber } from "@/lib/math";
import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useRatchet } from "@/sound/interface-audio";
import { createScrubCoalescer, type ScrubCoalescer } from "./scrub-coalescer";
import type { ScrubScale } from "./scrub-scale";
import {
  beginScrubSliderEditing,
  handleScrubSliderInputKeyDown,
  handleScrubSliderPointerDown,
  handleScrubSliderPointerMove,
  handleSliderKeyDown,
  type ScrubDragState,
} from "./scrub-slider-handlers";
import {
  getDragValuePerPixel,
  getScrubPercent,
  normalizeValue,
  resolveScrubValue,
} from "./scrub-slider-math";

interface ScrubSliderProps {
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  displayValue?: string | null;
  formatValue?: (value: number) => string;
  keyboardStep?: number;
  max: number;
  min: number;
  onScrubEnd?: () => void;
  onScrubStart?: () => void;
  onValueChange: (value: number) => void;
  overflowRecoveryPixels?: number;
  pixelsPerStep?: number;
  preserveDisplayValueWhileDragging?: boolean;
  preserveTypedValue?: boolean;
  scale?: ScrubScale;
  scrubMax?: number;
  scrubMin?: number;
  size?: "field";
  step?: number;
  value: number;
  valueBadge?: string | null;
}

const SCRUB_SIZE_CLASSES = {
  field:
    "h-(--field-height) rounded-(--field-scrub-radius) px-(--field-px) text-(length:--field-text)",
};

const useAutoSelectScrubSliderInput = (
  inputRef: RefObject<HTMLInputElement | null>,
  isEditing: boolean
) => {
  useEffect(() => {
    if (!isEditing) {
      return;
    }

    inputRef.current?.focus();
    inputRef.current?.select();
  }, [isEditing, inputRef]);
};

export const ScrubSlider = (props: ScrubSliderProps) => {
  const {
    ariaLabel,
    className,
    disabled = false,
    displayValue = null,
    formatValue = format,
    keyboardStep,
    max,
    min,
    onScrubEnd,
    onScrubStart,
    onValueChange,
    overflowRecoveryPixels = 80,
    pixelsPerStep = 2,
    preserveTypedValue = false,
    preserveDisplayValueWhileDragging = false,
    scale = "linear",
    scrubMax = max,
    scrubMin = min,
    size = "field",
    step = 1,
    value,
    valueBadge = null,
  } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const coalescerRef = useRef<ScrubCoalescer | null>(null);
  coalescerRef.current ??= createScrubCoalescer();
  const dragStateRef = useRef<ScrubDragState | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [draftValue, setDraftValue] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const dragMin = dragStateRef.current?.dragMin ?? scrubMin;
  const dragMax = dragStateRef.current?.dragMax ?? scrubMax;
  useAutoSelectScrubSliderInput(inputRef, isEditing);

  const commitScrubValue = (startValue: number, deltaValue: number) => {
    const overflowRecoveryValueSpan =
      overflowRecoveryPixels *
      getDragValuePerPixel(scrubMin, scrubMax, step, pixelsPerStep);

    onValueChange(
      resolveScrubValue(
        startValue,
        deltaValue,
        scrubMin,
        scrubMax,
        min,
        max,
        step,
        overflowRecoveryValueSpan
      )
    );
  };

  const commitTypedValue = (nextValue: number) => {
    onValueChange(
      preserveTypedValue
        ? clamp(nextValue, min, max)
        : normalizeValue(nextValue, min, max, step)
    );
  };

  const startEditing = () => {
    beginScrubSliderEditing({
      disabled,
      formatValue,
      setDraftValue,
      setIsEditing,
      value,
    });
  };

  const stopDragging = () => {
    const wasDragging = dragStateRef.current !== null;
    coalescerRef.current?.flush();
    dragStateRef.current = null;
    setIsDragging(false);

    if (wasDragging) {
      onScrubEnd?.();
    }
  };

  const commitDraftValue = () => {
    commitTypedValue(toNumber(draftValue, value));
    setIsEditing(false);
  };

  const visibleValue =
    displayValue && (!isDragging || preserveDisplayValueWhileDragging)
      ? displayValue
      : formatValue(value);
  const ariaValueText = [displayValue || formatValue(value), valueBadge]
    .filter(Boolean)
    .join(" ");
  const ratchet = useRatchet();
  const resolvedKeyboardStep = keyboardStep ?? step;

  return (
    <div
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      aria-valuemax={Number.isFinite(max) ? max : undefined}
      aria-valuemin={Number.isFinite(min) ? min : undefined}
      aria-valuenow={value}
      aria-valuetext={ariaValueText}
      className={cn(
        "canvas-cursor-scroll-horizontal group relative flex w-full touch-none select-none items-center overflow-hidden border border-[var(--control-border)] bg-[var(--control-surface)] text-foreground outline-none hover:border-[var(--control-border-hover)] hover:bg-[var(--control-surface-hover)] focus-visible:border-[var(--control-border-focus)]",
        SCRUB_SIZE_CLASSES[size],
        disabled && "pointer-events-none opacity-64",
        isDragging &&
          "border-[var(--control-border-hover)] bg-[var(--control-surface-active)]",
        className
      )}
      data-dragging={isDragging ? "true" : undefined}
      data-slot="scrub-slider"
      onDoubleClick={() => {
        startEditing();
      }}
      onKeyDown={(event) => {
        handleSliderKeyDown({
          disabled,
          event,
          isEditing,
          max,
          min,
          onStep: (deltaValue) => {
            commitScrubValue(value, deltaValue);
          },
          onValueChange,
          resolvedKeyboardStep,
          startEditing,
        });
      }}
      onLostPointerCapture={stopDragging}
      onPointerCancel={stopDragging}
      onPointerDown={(event) => {
        dragStateRef.current = handleScrubSliderPointerDown({
          disabled,
          dragMax: scrubMax,
          dragMin: scrubMin,
          event,
          isEditing,
          overflowRecoveryPixels,
          pixelsPerStep,
          setIsDragging,
          startValue: value,
          step,
        });

        if (dragStateRef.current) {
          coalescerRef.current?.reset(value);
          ratchet.reset();
          onScrubStart?.();
        }
      }}
      onPointerMove={(event) => {
        const clientX = event.clientX;
        handleScrubSliderPointerMove({
          dragState: dragStateRef.current,
          event,
          hardMax: max,
          hardMin: min,
          onValueChange: (next) => {
            coalescerRef.current?.schedule(next, (emitted) => {
              if (emitted !== value) {
                ratchet.move(emitted - value, clientX);
              }
              onValueChange(emitted);
            });
          },
          scale,
          step,
        });
      }}
      onPointerUp={stopDragging}
      ref={containerRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      title="Drag horizontally to scrub. Double-click or press Enter to type a value."
    >
      {!isEditing && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div
            className="absolute inset-y-0 left-0 bg-(--scrub-fill)"
            data-slot="scrub-slider-fill"
            style={{
              width: getScrubPercent(value, dragMin, dragMax, scale),
            }}
          />
        </div>
      )}

      {isEditing ? (
        <input
          className="relative z-10 h-full w-full min-w-0 bg-transparent ps-(--field-label-inset) tabular-nums outline-none"
          inputMode="decimal"
          onBlur={commitDraftValue}
          onChange={(event) => {
            setDraftValue(event.target.value);
          }}
          onKeyDown={(event) => {
            handleScrubSliderInputKeyDown({
              cancelEditing: () => {
                setIsEditing(false);
              },
              commitDraftValue,
              event,
            });
          }}
          ref={inputRef}
          value={draftValue}
        />
      ) : (
        <span className="pointer-events-none relative z-10 ml-auto flex min-w-0 items-center gap-1.5 ps-(--field-label-inset) font-medium text-foreground/84 tabular-nums">
          {valueBadge ? (
            <span className="shrink-0 rounded-full bg-foreground/7 px-1.5 py-0.5 font-semibold text-[10px] text-foreground/56 uppercase tracking-[0.08em]">
              {valueBadge}
            </span>
          ) : null}
          <span className="truncate">{visibleValue}</span>
        </span>
      )}
    </div>
  );
};

export { getScrubPercent, resolveScrubValue };
