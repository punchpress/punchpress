import type { InstancePresenceRecord } from "@punchpress/punch-schema";
import { useLayoutEffect, useRef } from "react";
import { CursorGlide } from "./cursor-glide";
import { useReducedMotion } from "./use-reduced-motion";

export const useCursorGlide = (
  { x, y }: NonNullable<InstancePresenceRecord["cursor"]>,
  kind: InstancePresenceRecord["kind"],
  zoom: number
) => {
  const root = useRef<HTMLDivElement>(null);
  const tip = useRef<SVGSVGElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const glide = useRef<CursorGlide | null>(null);
  const reduced = useReducedMotion();
  const scale = useRef(zoom);
  const frame = useRef<number | null>(null);

  useLayoutEffect(() => {
    scale.current = zoom;
  }, [zoom]);
  useLayoutEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      glide.current = null;
    },
    []
  );

  useLayoutEffect(() => {
    const anchor = root.current;
    const pointer = tip.current;
    const name = label.current;
    if (!(anchor && pointer && name)) return;

    const first = !glide.current;
    const motion =
      glide.current && !reduced ? glide.current : new CursorGlide({ x, y });
    glide.current = motion;
    const paint = () => {
      anchor.style.transform = `translate(${motion.point.x}px,${motion.point.y}px)`;
      pointer.style.transform = `rotate(${motion.angle}deg) scale(${1 - motion.press * 0.13})`;
      const top =
        21 + 5 * Math.cos((motion.angle * Math.PI) / 180) + motion.press * 1.6;
      name.style.transform = `translate(${13 + motion.labelShift}px,${top}px)`;
    };
    if (first || reduced) {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      paint();
      return;
    }
    motion.move({ x, y }, scale.current, kind);
    if (frame.current !== null) return;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      frame.current = motion.advance(elapsed, scale.current, kind)
        ? requestAnimationFrame(tick)
        : null;
      paint();
    };
    frame.current = requestAnimationFrame(tick);
  }, [x, y, kind, reduced]);

  return { root, tip, label };
};
