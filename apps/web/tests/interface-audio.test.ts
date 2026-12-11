import { describe, expect, test } from "bun:test";
import { createRatchet } from "@/sound/ratchet";
import { renderCue } from "@/sound/samples";

describe("slider feedback", () => {
  test("pitch rises on faster movement and settles on slowing down", () => {
    const { step } = createRatchet();
    step(1, 0, 0);
    const slow = step(1, 2, 50);
    const fast = step(1, 82, 100);
    const settled = step(1, 84, 220);
    expect(fast.rate).toBeGreaterThan(slow.rate * 1.2);
    expect(fast.rate).toBeLessThan(slow.rate * 1.5);
    expect(settled.rate).toBeLessThan(fast.rate);
  });
  test("reversals respond immediately and a new drag starts at rest", () => {
    const { step, reset } = createRatchet();
    const start = step(1, 5, 0);
    expect(step(0, 10, 10)).toBeNull();
    expect(step(1, 15, 12)).toBeNull();
    expect(step(-1, 10, 15)).not.toBeNull();
    reset();
    expect(step(1, 150, 18)).toEqual(start);
  });
  test("tempo follows physical travel regardless of the numeric range", () => {
    const small = createRatchet();
    const large = createRatchet();
    for (const time of [0, 30, 60, 90]) {
      expect(small.step(1, time, time)).toEqual(large.step(100, time, time));
    }
  });
  test("sounds decay to silence without clipping", () => {
    for (const cue of ["click", "clack", "ratchet"] as const) {
      const sample = renderCue(cue);
      const peak = Math.max(...sample.map(Math.abs));
      expect(peak).toBeGreaterThan(0.01);
      expect(peak).toBeLessThan(1);
      expect(Math.abs(sample.at(-1) ?? 1)).toBeLessThan(0.001);
    }
  });
});
