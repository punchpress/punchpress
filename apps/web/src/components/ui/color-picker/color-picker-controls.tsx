"use client";

import { useCallback, useRef, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { CHECKER_BG, clamp01, hsvToRgb } from "./color-picker-math";

const SQUARE_HEIGHT = 140;

export function SaturationSquare({
  h,
  onChange,
  s,
  v,
}: {
  h: number;
  onChange: (s: number, v: number) => void;
  s: number;
  v: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    frameId: number;
    pending: { s: number; v: number } | null;
    rect: DOMRect;
  } | null>(null);
  const [focused, setFocused] = useState(false);

  const flushDrag = useCallback(() => {
    const active = dragRef.current;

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
      onChange(next.s, next.v);
    }
  }, [onChange]);

  const computeSv = (rect: DOMRect, clientX: number, clientY: number) => ({
    s: clamp01((clientX - rect.left) / rect.width),
    v: 1 - clamp01((clientY - rect.top) / rect.height),
  });

  const { r, g, b } = hsvToRgb(h, s, v);

  return (
    <div
      aria-label="Saturation and brightness"
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={Math.round(s * 100)}
      aria-valuetext={`${Math.round(s * 100)}% saturation, ${Math.round(v * 100)}% brightness`}
      className="relative w-full touch-none select-none rounded-(--chrome-radius) outline-none"
      data-slot="color-picker-selection"
      onBlur={() => setFocused(false)}
      onFocus={(event) => {
        if (event.currentTarget.matches(":focus-visible")) {
          setFocused(true);
        }
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 0.1 : 0.01;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          onChange(clamp01(s - step), v);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          onChange(clamp01(s + step), v);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          onChange(s, clamp01(v + step));
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          onChange(s, clamp01(v - step));
        }
      }}
      onPointerCancel={() => {
        flushDrag();
        dragRef.current = null;
      }}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const rect = event.currentTarget.getBoundingClientRect();
        dragRef.current = { frameId: 0, pending: null, rect };
        const next = computeSv(rect, event.clientX, event.clientY);
        onChange(next.s, next.v);
      }}
      onPointerMove={(event) => {
        if (event.buttons !== 1) {
          return;
        }
        const active = dragRef.current;
        const rect = active?.rect ?? ref.current?.getBoundingClientRect();
        if (!rect) {
          return;
        }
        const next = computeSv(rect, event.clientX, event.clientY);
        if (!active) {
          onChange(next.s, next.v);
          return;
        }
        active.pending = next;
        if (!active.frameId) {
          active.frameId = window.requestAnimationFrame(flushDrag);
        }
      }}
      onPointerUp={() => {
        flushDrag();
        dragRef.current = null;
      }}
      ref={ref}
      role="slider"
      style={{
        background: `linear-gradient(to top, var(--color-black), transparent), linear-gradient(to right, var(--color-white), hsl(${h}, 100%, 50%))`,
        boxShadow: focused ? "0 0 0 2px var(--ring)" : undefined,
        height: SQUARE_HEIGHT,
      }}
      tabIndex={0}
    >
      <div
        className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow-[0_0_0_1px_rgb(0_0_0_/_0.45)]"
        style={{
          backgroundColor: `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`,
          left: `${s * 100}%`,
          top: `${(1 - v) * 100}%`,
        }}
      />
    </div>
  );
}

export function HueSlider({
  h,
  onChange,
}: {
  h: number;
  onChange: (h: number) => void;
}) {
  return (
    <Slider
      aria-label="Color picker slider"
      data-slider-label="Hue"
      hideFill
      max={360}
      onChange={(value) => onChange(Array.isArray(value) ? value[0] : value)}
      showValue={false}
      thumbBorderColor="var(--color-white)"
      thumbColor={`hsl(${h}, 100%, 50%)`}
      trackClassName="h-3 border-transparent"
      trackStyle={{
        background:
          "linear-gradient(to right, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))",
      }}
      value={Math.round(h)}
    />
  );
}

export function AlphaSlider({
  a,
  onChange,
  solidColor,
}: {
  a: number;
  onChange: (a: number) => void;
  solidColor: string;
}) {
  const transparentColor = solidColor
    .replace("rgb(", "rgba(")
    .replace(")", ", 0)");

  return (
    <Slider
      aria-label="Color picker slider"
      data-slider-label="Alpha"
      hideFill
      max={100}
      onChange={(value) =>
        onChange((Array.isArray(value) ? value[0] : value) / 100)
      }
      showValue={false}
      thumbBorderColor="var(--color-white)"
      thumbColor={solidColor}
      trackClassName="h-3 border-transparent"
      trackStyle={{
        backgroundClip: "padding-box, padding-box",
        backgroundImage: `linear-gradient(to right, ${transparentColor}, ${solidColor}), ${CHECKER_BG.backgroundImage}`,
        backgroundOrigin: "padding-box, padding-box",
        backgroundRepeat: "no-repeat, repeat",
        backgroundSize: `100% 100%, ${CHECKER_BG.backgroundSize}`,
      }}
      value={Math.round(a * 100)}
    />
  );
}
