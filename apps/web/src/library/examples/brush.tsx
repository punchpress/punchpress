import { BrushFields } from "@/components/panels/properties/brush-fields";
import { SectionLookProvider } from "@/components/panels/properties/section-look";

export const Example = () => (
  <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
    <SectionLookProvider look="card">
      <BrushFields />
    </SectionLookProvider>
  </div>
);
