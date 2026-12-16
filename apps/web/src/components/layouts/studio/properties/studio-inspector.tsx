import { usePropertiesPanelLayout } from "../../../panels/properties/use-properties-panel-layout";
import { useStudioPanels } from "../studio-panels";
import { CardProperties } from "./card-properties";
import { DocumentProperties } from "./document/document-properties";
import { LayersAside } from "./layers-aside";

export const StudioInspector = () => {
  const panels = useStudioPanels();
  const layout = usePropertiesPanelLayout();
  const hasProperties =
    layout.selectionKind !== "none" ||
    layout.rasterTool ||
    layout.selectionTool;

  return (
    <>
      <LayersAside hidden={panels?.layers === false} />
      <aside
        aria-label="Properties"
        className="pointer-events-none absolute top-(--pane-top) right-(--pane-inset) bottom-(--pane-bottom) z-30 w-(--pane-width) *:pointer-events-auto"
        data-side="right"
        hidden={panels?.inspector === false}
      >
        {hasProperties ? (
          <CardProperties layout={layout} />
        ) : (
          <DocumentProperties />
        )}
      </aside>
    </>
  );
};
