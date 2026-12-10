import { Canvas } from "../../canvas/canvas";
import { DesignerCanvas } from "../../designer/designer";
import { StudioInspector } from "./properties/studio-inspector";
import { StudioTitleBar } from "./studio-title-bar";
import { StudioToolRail } from "./studio-tool-rail";
import { ZoomPill } from "./zoom-pill";

// Studio: a Fresco-style layout. Tools live on a rail down the left; the right
// column stacks the selection's settings above a docked Layers panel.
export const StudioLayout = ({ documentCommands }) => {
  return (
    <>
      <StudioTitleBar documentCommands={documentCommands} />

      <DesignerCanvas>
        <Canvas toolbar={<ZoomPill className="canvas-bottom-toolbar" />} />
      </DesignerCanvas>

      <StudioToolRail />
      <StudioInspector />
    </>
  );
};
