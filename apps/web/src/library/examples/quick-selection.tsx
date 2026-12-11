import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { SelectionToolFields } from "@/components/panels/properties/selection-tool-fields/selection-tool-fields";

export const Example = () => (
  <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
    <SectionLookProvider look="card">
      <SelectionToolFields tool="quickSelection" />
    </SectionLookProvider>
  </div>
);
