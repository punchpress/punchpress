import type { ReactElement } from "react";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/components/ui/tooltip";

export const ActionHint = ({
  children,
  label,
  shortcut,
  side = "top",
}: {
  children: ReactElement;
  label: string;
  shortcut?: string;
  side?: "top" | "bottom" | "left" | "right";
}) => (
  <Tooltip>
    <TooltipTrigger render={children} />
    <TooltipPopup side={side}>
      {label}
      {shortcut && <Kbd className="ms-2">{shortcut}</Kbd>}
    </TooltipPopup>
  </Tooltip>
);
