import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import {
  ARTBOARD_ICON,
  addArtboardToCurrentView,
} from "../../canvas/canvas-tools";
import { HistoryButtons } from "./history-buttons";
import { Navigator } from "./navigator";
import { Rail, RailSeparator } from "./rail";
import { RailToolGroup } from "./rail-tool-group";
import { ShowResolvedCommentsToggle } from "./show-resolved-comments-toggle";
import { StudioColorWell } from "./studio-color-well";
import { useToolItems } from "./use-tool-items";

export const StudioToolRail = () => (
  <div className="studio-dock pointer-events-none absolute inset-x-(--pane-inset) bottom-4 z-30 grid items-center">
    <Rail
      className="studio-history justify-self-start"
      orientation="horizontal"
    >
      <HistoryButtons />
    </Rail>
    <ToolDock />
    <Navigator />
  </div>
);

export const ToolDock = () => {
  const editor = useEditor();
  const { lassos, marquees, shapes, tools } = useToolItems();

  return (
    <Rail
      aria-label="Tools"
      className="canvas-bottom-toolbar"
      orientation="horizontal"
    >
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
      <RailToolGroup items={tools("bucket")} />
      <Button
        aria-label="Add artboard"
        onClick={() => addArtboardToCurrentView(editor)}
        size="icon-toolbar"
        title="Add artboard"
        variant="ghost"
      >
        <Icon icon={ARTBOARD_ICON} strokeWidth={1.6} />
      </Button>
      <RailSeparator />
      <RailToolGroup items={tools("comment")} />
      <ShowResolvedCommentsToggle />
      <RailSeparator />
      <StudioColorWell />
    </Rail>
  );
};
