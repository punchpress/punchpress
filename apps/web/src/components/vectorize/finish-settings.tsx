import type { VectorizeOptions } from "@punchpress/vectorizer";
import { FieldRow } from "@/components/panels/properties/field-primitives";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Finish = NonNullable<VectorizeOptions["finish"]>;

const finishes = {
  print: ["Print", "Choose flat inks, bands or dots by area"],
  preserve: ["Preserve", "Keep smooth gradients where possible"],
  illustrated: ["Illustrated", "Shape light and shadow with flat colors"],
  solid: ["Solid", "Use one ink per shaded area"],
  halftone: ["Halftone", "Shade with variable-size dots"],
} satisfies Record<Finish, string[]>;

const swatches = {
  print: "linear-gradient(115deg,#402a86 32%,#8364ed 32% 62%,#e1ceff 62%)",
  preserve: "linear-gradient(115deg,#402a86,#8364ed,#e1ceff)",
  illustrated:
    "radial-gradient(ellipse 65% 90% at 80% 20%,#e1ceff 36%,#8364ed 38% 83%,#402a86 85%)",
  solid: "#8364ed",
  halftone:
    "radial-gradient(circle,#402a86 1.1px,transparent 1.3px) 0 0/4px 4px #e1ceff",
};

const Sample = ({ finish, large }: { finish: Finish; large?: boolean }) => (
  <span
    aria-hidden="true"
    className={
      large ? "h-6 w-8 shrink-0 rounded-(--field-radius)" : "h-3 w-5 rounded-xs"
    }
    style={{ background: swatches[finish] }}
  />
);

export const FinishSettings = ({
  options,
  update,
}: {
  options: VectorizeOptions;
  update: (patch: VectorizeOptions) => void;
}) => {
  const finish = options.finish ?? "print";
  return (
    <>
      <FieldRow label="Finish">
        <Select<Finish>
          value={finish}
          onValueChange={(next) => {
            if (next && next !== finish) update({ finish: next });
          }}
        >
          <SelectTrigger aria-label="Finish" size="field">
            <SelectValue>
              {() => (
                <span className="flex items-center gap-2">
                  <Sample finish={finish} />
                  {finishes[finish][0]}
                </span>
              )}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            {(Object.keys(finishes) as Finish[]).map((value) => (
              <SelectItem key={value} value={value} label={finishes[value][0]}>
                <span className="flex items-center gap-2 py-0.5">
                  <Sample finish={value} large />
                  <span className="grid text-xs">
                    <span className="font-medium">{finishes[value][0]}</span>
                    <span className="text-muted-foreground text-(length:--field-text)">
                      {finishes[value][1]}
                    </span>
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldRow>
      {finish === "halftone" && (
        <>
          <FieldRow label="Spacing">
            <ScrubSlider
              ariaLabel="Dot spacing"
              min={1}
              max={64}
              value={options.dotSpacing ?? 1}
              onValueChange={(value) =>
                update({ dotSpacing: value === 1 ? undefined : value })
              }
              formatValue={(value) => (value === 1 ? "Auto" : `${value} px`)}
              size="field"
            />
          </FieldRow>
          <FieldRow label="Angle">
            <ScrubSlider
              ariaLabel="Dot angle"
              min={0}
              max={90}
              value={options.dotAngle ?? 45}
              onValueChange={(dotAngle) => update({ dotAngle })}
              formatValue={(value) => `${value}°`}
              size="field"
            />
          </FieldRow>
        </>
      )}
    </>
  );
};
