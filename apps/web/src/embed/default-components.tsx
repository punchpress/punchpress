import { CanvasSelectionToolbar } from "../components/canvas/canvas-overlay/toolbar/selection-toolbar";
import { CommandMenu } from "../components/command-menu/command-menu";
import { NodeContextMenu } from "../components/context-menus/node-context-menu";
import { StudioInspector } from "../components/layouts/studio/properties/studio-inspector";
import { StudioToolRail } from "../components/layouts/studio/studio-tool-rail";
import { ZoomPill } from "../components/layouts/studio/zoom-pill";
import type { PunchPressComponents } from "./types";

const StudioZoomControl = () => {
  return <ZoomPill className="canvas-bottom-toolbar" />;
};

export const STUDIO_COMPONENTS: Required<PunchPressComponents> = {
  CommandMenu,
  ContextMenu: NodeContextMenu,
  InFrontOfTheCanvas: null,
  Inspector: StudioInspector,
  SelectionToolbar: CanvasSelectionToolbar,
  ToolRail: StudioToolRail,
  Toolbar: StudioZoomControl,
  TopBar: null,
};
