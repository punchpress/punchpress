import type { Select as BaseSelectPrimitive } from "@base-ui/react/select";
import type { VariantProps } from "class-variance-authority";
import type { selectTriggerVariants } from "./select-styles";

export type SelectTriggerProps = BaseSelectPrimitive.Trigger.Props &
  VariantProps<typeof selectTriggerVariants>;

export type SelectPopupProps = BaseSelectPrimitive.Popup.Props &
  Pick<
    BaseSelectPrimitive.Positioner.Props,
    | "align"
    | "alignItemWithTrigger"
    | "alignOffset"
    | "anchor"
    | "side"
    | "sideOffset"
  >;
