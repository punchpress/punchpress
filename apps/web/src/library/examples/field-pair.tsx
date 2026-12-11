import {
  FieldPair,
  FieldRow,
  Section,
} from "@/components/panels/properties/field-primitives";
import { SectionLookProvider } from "@/components/panels/properties/section-look";
import { Input } from "@/components/ui/input";
export const Example = () => (
  <div className="studio-inspector w-(--pane-width)">
    <SectionLookProvider look="card">
      <Section title="Frame">
        <FieldPair label="Size">
          <FieldRow label="W">
            <Input aria-label="Width" defaultValue="4500" size="field" />
          </FieldRow>
          <FieldRow label="H">
            <Input aria-label="Height" defaultValue="5400" size="field" />
          </FieldRow>
        </FieldPair>
        <FieldRow label="Name">
          <Input
            aria-label="Frame name"
            defaultValue="Island Lights"
            size="field"
          />
        </FieldRow>
      </Section>
    </SectionLookProvider>
  </div>
);
