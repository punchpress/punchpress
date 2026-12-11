import { AppearancePanel } from "@/components/panels/properties/appearance/appearance";
import { SectionLookProvider } from "@/components/panels/properties/section-look";

export const Example = () => (
  <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
    <SectionLookProvider look="card">
      <AppearancePanel />
    </SectionLookProvider>
  </div>
);
