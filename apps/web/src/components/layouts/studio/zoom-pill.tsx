import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, Remove01Icon } from "@hugeicons-pro/core-stroke-rounded";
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
        <HugeiconsIcon
          color="currentColor"
          icon={Remove01Icon}
          strokeWidth={1.8}
        />
      </Button>
      <CanvasZoomControl />
      <Button
        aria-label="Zoom in"
        onClick={() => editor.zoomIn()}
        size="icon-toolbar"
        title="Zoom in"
        variant="ghost"
      >
        <HugeiconsIcon
          color="currentColor"
          icon={Add01Icon}
          strokeWidth={1.8}
        />
      </Button>
    </Rail>
  );
};
