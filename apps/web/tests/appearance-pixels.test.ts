import { expect, test } from "bun:test";
import { expectColor } from "./e2e/helpers/appearance-sweep";

test("color checks require a complete RGB observation even at a matching prefix", () => {
  const red = [255, 0, 0];
  expectColor(red, red, "red", 0);
  expect(() => expectColor([255, 0, 1], red, "blue changed", 0)).toThrow();
  for (const sample of [[], [255], [255, 0, Number.NaN]]) {
    expect(() => expectColor(sample, red, "missing channel", 0)).toThrow();
  }
});
