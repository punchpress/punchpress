import { PenIcon as PenTool } from "@/components/canvas/tool-glyphs";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const Example = () => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button aria-label="Pen tool" size="icon-toolbar" variant="outline" />
      }
    >
      <PenTool />
    </TooltipTrigger>
    <TooltipContent>Pen tool · P</TooltipContent>
  </Tooltip>
);
