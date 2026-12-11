import { EffectsPanel } from "@/components/panels/properties/effects/effects";
import { SectionLookProvider } from "@/components/panels/properties/section-look";

export const Example = () => (
  <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
    <SectionLookProvider look="card">
      <EffectsPanel />
    </SectionLookProvider>
  </div>
);
