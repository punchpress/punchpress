import { Popover, PopoverContent } from "@/components/ui/popover";
import { CanvasZoomControl } from "../../canvas/canvas-zoom-control";
import { NavigatorPanel } from "./navigator";
import { Rail } from "./rail";

export const ZoomPill = () => (
  <Rail className="studio-zoom justify-self-end" orientation="horizontal">
    <Popover modal={false}>
      <CanvasZoomControl />
      <PopoverContent
        align="end"
        className="flex flex-col gap-2"
        side="top"
        sideOffset={8}
      >
        <NavigatorPanel />
      </PopoverContent>
    </Popover>
  </Rail>
);
