import { CommandMenu } from "../components/command-menu/command-menu";
import { StudioInspector } from "../components/layouts/studio/properties/studio-inspector";
import { StudioToolRail } from "../components/layouts/studio/studio-tool-rail";
import { ZoomPill } from "../components/layouts/studio/zoom-pill";
import type { PunchPressComponents } from "./types";

const DefaultZoomControl = () => {
  return <ZoomPill className="canvas-bottom-toolbar" />;
};

export const DEFAULT_COMPONENTS: Required<PunchPressComponents> = {
  CommandMenu,
  InFrontOfTheCanvas: null,
  Inspector: StudioInspector,
  ToolRail: StudioToolRail,
  TopBar: null,
  ZoomControl: DefaultZoomControl,
};
