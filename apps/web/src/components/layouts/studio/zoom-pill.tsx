import { MinusIcon, PlusIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";

import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import { CanvasZoomControl } from "../../canvas/canvas-zoom-control";
import { Rail } from "./rail";

export const ZoomPill = ({ className }: { className?: string }) => {
  const editor = useEditor();

  return (
    <Rail className={className} orientation="horizontal">
      <Button
        aria-label="Zoom out"
        onClick={() => editor.zoomOut()}
        size="icon-toolbar"
        title="Zoom out"
        variant="ghost"
      >
        <Icon color="currentColor" icon={MinusIcon} strokeWidth={1.8} />
      </Button>
      <CanvasZoomControl />
      <Button
        aria-label="Zoom in"
        onClick={() => editor.zoomIn()}
        size="icon-toolbar"
        title="Zoom in"
        variant="ghost"
      >
        <Icon color="currentColor" icon={PlusIcon} strokeWidth={1.8} />
      </Button>
    </Rail>
  );
};
