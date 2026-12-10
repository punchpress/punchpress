// Plain, serializable option schemas a host (or an agent) renders and sets.
// Values are always in stored units: `percent` stores 0..1 and displays ×100.
interface OptionSpecBase {
  /** Secondary option a host can tuck behind a disclosure. */
  advanced?: boolean;
  id: string;
  label: string;
}

export interface NumberOptionSpec extends OptionSpecBase {
  /** Display curve hint for sliders over wide ranges. */
  curve?: "log";
  kind: "number" | "range";
  max?: number;
  min?: number;
  step?: number;
  unit?: "px" | "deg" | "percent";
}

export interface EnumOptionSpec extends OptionSpecBase {
  kind: "enum";
  values: readonly { label: string; value: string }[];
}

export interface BoolOptionSpec extends OptionSpecBase {
  kind: "bool";
}

export interface ColorOptionSpec extends OptionSpecBase {
  allowNone?: boolean;
  kind: "color";
}

export interface FontOptionSpec extends OptionSpecBase {
  kind: "font";
}

export type OptionSpec =
  | NumberOptionSpec
  | EnumOptionSpec
  | BoolOptionSpec
  | ColorOptionSpec
  | FontOptionSpec;

export type SharedValue<T> = { type: "shared"; value: T } | { type: "mixed" };

export interface OptionState {
  spec: OptionSpec;
  value: SharedValue<unknown>;
}

export interface OptionGroup {
  id: string;
  label: string;
  options: OptionState[];
}

export type OptionScope = "tool" | "selection";

export interface OptionScrub {
  cancel(): void;
  commit(): void;
}
