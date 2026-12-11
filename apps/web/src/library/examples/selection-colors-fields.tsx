import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { SelectionColorsFields } from "@/components/panels/properties/selection-colors-fields";

export const Example = () => {
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <SelectionColorsFields />
      </SectionLookProvider>
    </div>
  );
};
