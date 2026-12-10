import { usePropertiesPanelLayout } from "../../../panels/properties/use-properties-panel-layout";
import { StudioLayers } from "../studio-layers";
import { CardProperties } from "./card-properties";
import { DocumentProperties } from "./document/document-properties";

// Studio's right column: the selection's cards on top, scrolling when they run
// long, and Layers docked at the bottom at a fixed height. With nothing
// selected the document's own cards take the top.
export const StudioInspector = () => {
  const layout = usePropertiesPanelLayout();
  const hasProperties =
    layout.selectionKind !== "none" ||
    layout.rasterTool ||
    layout.selectionTool;

  return (
    <aside
      className="pointer-events-none absolute top-(--pane-top) right-(--pane-inset) bottom-(--pane-bottom) z-30 flex w-(--pane-width) flex-col justify-between gap-1.5 [--field-radius:6px] [--field-scrub-radius:6px] [--layers-height:min(320px,40cqh)] [--pane-radius:12px] [--section-card-radius:12px] *:pointer-events-auto"
      data-side="right"
    >
      {hasProperties ? <CardProperties /> : <DocumentProperties />}
      <StudioLayers />
    </aside>
  );
};
