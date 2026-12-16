import { QuickActionsCard } from "@/components/layouts/studio/properties/quick-actions";
import { usePropertiesPanelLayout } from "@/components/panels/properties/use-properties-panel-layout";

export const Example = () => {
  const layout = usePropertiesPanelLayout();

  return (
    <div className="studio-inspector w-(--pane-width)">
      <QuickActionsCard canDelete={layout.canDelete} nodeId={layout.nodeId} />
    </div>
  );
};
