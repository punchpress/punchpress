import { CardProperties } from "@/components/layouts/studio/properties/card-properties";
import { usePropertiesPanelLayout } from "@/components/panels/properties/use-properties-panel-layout";

export const Example = () => {
  const layout = usePropertiesPanelLayout();

  return (
    <div className="w-(--pane-width)">
      <CardProperties layout={layout} />
    </div>
  );
};
