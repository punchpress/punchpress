import { usePropertiesPanelLayout } from "../../../panels/properties/use-properties-panel-layout";
import { StudioLayers } from "../studio-layers";
import { useStudioPanels } from "../studio-panels";
import { CardProperties } from "./card-properties";
import { DocumentProperties } from "./document/document-properties";

export const StudioInspector = () => {
  const panels = useStudioPanels();
  const layout = usePropertiesPanelLayout();
  const hasProperties =
    layout.selectionKind !== "none" ||
    layout.rasterTool ||
    layout.selectionTool;

  return (
    <>
      <aside
        aria-label="Layers"
        className="absolute top-(--pane-top) left-(--pane-inset) z-30 max-h-[calc(100%-var(--pane-top)-var(--pane-bottom))] w-(--layers-width)"
        data-side="left"
        hidden={panels?.layers === false}
      >
        <StudioLayers />
      </aside>
      <aside
        aria-label="Properties"
        className="pointer-events-none absolute top-(--pane-top) right-(--pane-inset) bottom-(--pane-bottom) z-30 w-(--pane-width) *:pointer-events-auto"
        data-side="right"
        hidden={panels?.inspector === false}
      >
        {hasProperties ? <CardProperties /> : <DocumentProperties />}
      </aside>
    </>
  );
};
