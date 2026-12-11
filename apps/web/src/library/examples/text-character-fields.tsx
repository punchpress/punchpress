import { Section } from "@/components/panels/properties/field-primitives";
import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { TextCharacterFields } from "@/components/panels/properties/text-character-fields";

export const Example = () => {
  return (
    <div className="studio-inspector w-(--pane-width)" data-properties-panel="">
      <SectionLookProvider look="card">
        <Section title="Character">
          <TextCharacterFields />
        </Section>
      </SectionLookProvider>
    </div>
  );
};
