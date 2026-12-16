import { describe, expect, test } from "bun:test";
import { getScrubValueAtRatio } from "@/components/ui/scrub-scale";
import {
  getScrubPercent,
  resolveScrubValue,
} from "@/components/ui/scrub-slider";

describe("ScrubSlider", () => {
  test("allows overscroll beyond the scrub range while keeping hard bounds", () => {
    const nextValue = resolveScrubValue(
      450,
      400,
      -500,
      500,
      -1000,
      10_000,
      1,
      80
    );

    expect(nextValue).toBe(850);
    expect(getScrubPercent(nextValue, -500, 500)).toBe("100%");
  });

  test("recovers back toward the scrub range from overscrolled values", () => {
    const nextValue = resolveScrubValue(
      850,
      -120,
      -500,
      500,
      -1000,
      10_000,
      1,
      80
    );

    expect(nextValue).toBeLessThan(850);
    expect(nextValue).toBeLessThan(500);
    expect(nextValue).toBeGreaterThan(450);
  });

  test("log scale gives each tenfold step the same track distance", () => {
    expect(getScrubPercent(1, 1, 10_000, "log")).toBe("0%");
    expect(getScrubPercent(100, 1, 10_000, "log")).toBe("50%");
    expect(getScrubPercent(10_000, 1, 10_000, "log")).toBe("100%");
    expect(getScrubValueAtRatio(0.75, 1, 10_000, "log")).toBeCloseTo(1000);
  });
});
