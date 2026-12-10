import type { OptionControl, OptionScrub } from "@punchpress/react";
import { useEffect, useRef } from "react";

// One generic control per spec kind. Range drags run as a scrub, so a drag
// is one undo step for selection options.
export const OptionField = ({ option }: { option: OptionControl }) => {
  const { spec, value } = option;
  const current = value.type === "shared" ? value.value : undefined;

  return (
    <label className="host-field">
      <span>{spec.label}</span>
      {renderControl(option, current)}
    </label>
  );
};

const renderControl = (option: OptionControl, current: unknown) => {
  const { spec } = option;

  switch (spec.kind) {
    case "range":
      return <RangeControl option={option} />;
    case "number":
      return (
        <input
          aria-label={spec.label}
          max={spec.max}
          min={spec.min}
          onChange={(event) => option.set(event.target.valueAsNumber)}
          placeholder={current === undefined ? "Mixed" : undefined}
          step={spec.step}
          type="number"
          value={typeof current === "number" ? round(current) : ""}
        />
      );
    case "enum":
      return (
        <select
          aria-label={spec.label}
          onChange={(event) => option.set(event.target.value)}
          value={typeof current === "string" ? current : ""}
        >
          {current === undefined ? <option value="">Mixed</option> : null}
          {spec.values.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>
      );
    case "bool":
      return (
        <input
          aria-label={spec.label}
          checked={current === true}
          onChange={(event) => option.set(event.target.checked)}
          type="checkbox"
        />
      );
    case "color":
      return (
        <input
          aria-label={spec.label}
          onChange={(event) => option.set(event.target.value)}
          type="color"
          value={typeof current === "string" ? toHex(current) : "#000000"}
        />
      );
    case "font":
      return (
        <input
          aria-label={spec.label}
          defaultValue={(current as { family?: string } | undefined)?.family}
          key={(current as { family?: string } | undefined)?.family}
          onBlur={(event) => option.set({ family: event.target.value })}
          type="text"
        />
      );
    default:
      return null;
  }
};

const RangeControl = ({ option }: { option: OptionControl }) => {
  const { spec, value } = option;
  const scrub = useRef<OptionScrub | null>(null);
  const settle = () => {
    scrub.current?.commit();
    scrub.current = null;
  };

  useEffect(() => () => scrub.current?.commit(), []);

  if (spec.kind !== "range") {
    return null;
  }

  const current = value.type === "shared" ? Number(value.value) : spec.min;

  return (
    <>
      <input
        aria-label={spec.label}
        max={spec.max}
        min={spec.min}
        onChange={(event) => option.set(event.target.valueAsNumber)}
        onLostPointerCapture={settle}
        onPointerCancel={settle}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          scrub.current = option.beginScrub();
        }}
        onPointerUp={settle}
        step={spec.step ?? "any"}
        type="range"
        value={current ?? 0}
      />
      <output>
        {value.type === "mixed" ? "Mixed" : formatValue(spec.unit, current)}
      </output>
    </>
  );
};

const formatValue = (unit: string | undefined, value: number | undefined) => {
  if (value === undefined) {
    return "";
  }

  if (unit === "percent") {
    return `${Math.round(value * 100)}%`;
  }

  return `${round(value)}${unit === "deg" ? "°" : ""}`;
};

const round = (value: number) => Math.round(value * 100) / 100;

const toHex = (color: string) => {
  return /^#[0-9a-f]{6}$/i.test(color) ? color : "#000000";
};
