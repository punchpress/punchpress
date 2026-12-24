import { expect, test } from "bun:test";
import { vectorizerUrl } from "./vectorizer-url";

test("desktop traces request Print by default and omit finish for editable Preserve gradients", () => {
  expect(vectorizerUrl({})?.search).toBe("?finish=print");
  expect(
    vectorizerUrl({ finish: "preserve", dotAngle: 0, dotSpacing: 4 })?.search
  ).toBe("");
});

test("switching away from Halftone drops stale dot controls and keeps trace settings", () => {
  for (const finish of ["print", "solid", "illustrated"] as const) {
    const url = vectorizerUrl({
      mode: "flat",
      colors: 12,
      detail: "fine",
      background: "remove",
      finish,
      dotSpacing: 12,
      dotAngle: 30,
    });
    expect(Object.fromEntries(url?.searchParams ?? [])).toEqual({
      mode: "flat",
      colors: "12",
      detail: "fine",
      background: "remove",
      finish,
    });
  }
});

test("Halftone keeps automatic spacing, fractional angles, and inclusive bounds", () => {
  const auto = vectorizerUrl({ finish: "halftone", dotAngle: 22.5 });
  expect(Object.fromEntries(auto?.searchParams ?? [])).toEqual({
    finish: "halftone",
    dotAngle: "22.5",
  });
  for (const [dotSpacing, dotAngle] of [
    [2, 0],
    [64, 90],
  ]) {
    const url = vectorizerUrl({ finish: "halftone", dotSpacing, dotAngle });
    expect(url?.searchParams.get("dotSpacing")).toBe(String(dotSpacing));
    expect(url?.searchParams.get("dotAngle")).toBe(String(dotAngle));
  }
});

test("invalid Halftone controls stop the upload", () => {
  for (const dotSpacing of [1, 2.5, 65, Number.NaN]) {
    expect(vectorizerUrl({ finish: "halftone", dotSpacing })).toBeNull();
  }
  for (const dotAngle of [-1, 91, Number.NaN]) {
    expect(vectorizerUrl({ finish: "halftone", dotAngle })).toBeNull();
  }
});
