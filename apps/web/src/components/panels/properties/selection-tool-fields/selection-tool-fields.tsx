import type { ComponentType } from "react";
import { Section } from "../field-primitives";
import { LassoFields } from "./lasso-fields";
import { MarqueeFields } from "./marquee-fields";
import { PixelSamplingFields } from "./pixel-sampling-fields";
import { SelectionModeField } from "./selection-mode-field";

const SELECTION_TOOL_FIELDS: Record<string, ComponentType> = {
  lasso: LassoFields,
  magicWand: PixelSamplingFields,
  marquee: MarqueeFields,
  quickSelection: PixelSamplingFields,
};

export const SelectionToolFields = ({ tool }: { tool: string }) => {
  const ToolFields = SELECTION_TOOL_FIELDS[tool];

  return (
    <Section title="Selection">
      <SelectionModeField />
      {ToolFields ? <ToolFields /> : null}
    </Section>
  );
};
