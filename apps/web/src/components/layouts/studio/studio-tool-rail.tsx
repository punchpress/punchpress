import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import {
  ARTBOARD_ICON,
  addArtboardToCurrentView,
  ToolIcon,
} from "../../canvas/canvas-tools";
import { Rail, RailSeparator } from "./rail";
import { RailToolGroup } from "./rail-tool-group";
import { ShowResolvedCommentsToggle } from "./show-resolved-comments-toggle";
import { StudioColorWell } from "./studio-color-well";
import { useToolItems } from "./use-tool-items";

// Fresco-style tool rail down the left edge: one button per tool family, the
// rest of each family a hover away, and the selection's color at the foot.
export const StudioToolRail = () => {
  const editor = useEditor();
  const { lassos, marquees, shapes, tools } = useToolItems();

  return (
    <div className="pointer-events-none absolute top-(--pane-top) left-(--pane-inset) z-30">
      <Rail aria-label="Tools">
        <RailToolGroup items={tools("pointer", "node")} />
        <RailToolGroup items={tools("hand")} />
        <RailToolGroup items={marquees} />
        <RailToolGroup items={lassos} />
        <RailToolGroup items={tools("quickSelection", "magicWand")} />
        <RailSeparator />
        <RailToolGroup items={tools("pen")} />
        <RailToolGroup items={tools("text")} />
        <RailToolGroup items={shapes} />
        <RailToolGroup items={tools("brush")} />
        <RailToolGroup items={tools("eraser")} />
        <Button
          aria-label="Add artboard"
          onClick={() => addArtboardToCurrentView(editor)}
          size="icon-toolbar"
          title="Add artboard"
          variant="ghost"
        >
          <ToolIcon icon={ARTBOARD_ICON} strokeWidth={1.6} />
        </Button>
        <RailSeparator />
        <RailToolGroup items={tools("comment")} />
        <ShowResolvedCommentsToggle />
        <RailSeparator />
        <StudioColorWell />
      </Rail>
    </div>
  );
};
