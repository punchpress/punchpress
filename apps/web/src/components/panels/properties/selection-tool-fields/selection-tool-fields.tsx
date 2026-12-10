import type { ComponentType } from "react";
import { Section } from "../field-primitives";
import { LassoFields } from "./lasso-fields";
import { MarqueeFields } from "./marquee-fields";
import { PixelSamplingFields } from "./pixel-sampling-fields";
import { SelectionModeField } from "./selection-mode-field";

// Photoshop's options bar for the pixel selection tools: the shared mode
// buttons, then the active tool's own fields. A new selection tool adds one
// entry here, composing the shared parts in `selection-edge-fields`.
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
