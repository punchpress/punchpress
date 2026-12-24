import type { VectorizeOptions } from "@punchpress/vectorizer";
import { ResetIcon } from "@/components/icons/editing";
import { Segments } from "@/components/image-tools/segments";
import { FieldRow } from "@/components/panels/properties/field-primitives";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker/color-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { FinishSettings } from "./finish-settings";

export const TraceSettings = ({
  options,
  update,
}: {
  options: VectorizeOptions;
  update: (options: VectorizeOptions) => void;
}) => (
  <div className="grid gap-2">
    <FieldRow label="Mode">
      <Segments
        label="Mode"
        choices={{ auto: "Auto", flat: "Flat", ink: "Ink" }}
        value={options.mode ?? "auto"}
        onChange={(mode) =>
          update({ mode, colors: undefined, threshold: undefined })
        }
      />
    </FieldRow>
    {(!options.mode || options.mode === "auto") && (
      <FinishSettings options={options} update={update} />
    )}
    {options.mode === "flat" && (
      <FieldRow label="Colors">
        <ScrubSlider
          ariaLabel="Maximum colors"
          min={2}
          max={32}
          onValueChange={(colors) => update({ colors })}
          size="field"
          value={options.colors ?? 16}
        />
      </FieldRow>
    )}
    {options.mode === "ink" && (
      <FieldRow label="Threshold">
        <ScrubSlider
          ariaLabel="Ink threshold"
          min={1}
          max={99}
          onValueChange={(percent) => update({ threshold: percent / 100 })}
          size="field"
          formatValue={(percent) => `${percent}%`}
          value={Math.round((options.threshold ?? 0.5) * 100)}
        />
      </FieldRow>
    )}
    <FieldRow label="Detail">
      <Segments
        label="Detail"
        choices={{ smooth: "Smooth", balanced: "Balanced", fine: "Fine" }}
        value={options.detail ?? "balanced"}
        onChange={(detail) => update({ detail })}
      />
    </FieldRow>
    {options.mode !== "ink" && (
      <FieldRow label="Background">
        <Segments
          label="Background"
          choices={{ keep: "Keep", remove: "Remove", knockout: "Knockout" }}
          value={options.background ?? "keep"}
          onChange={(background) => update({ background })}
        />
      </FieldRow>
    )}
  </div>
);

export const TraceInks = ({
  inks,
  edits,
  paint,
}: {
  inks: string[];
  edits: Map<string, string>;
  paint: (edits: Map<string, string>) => void;
}) => (
  <section className="grid gap-2 border-t pt-3">
    <div className="flex h-(--field-height) items-center justify-between">
      <h3 className="font-medium">
        Inks{" "}
        <span className="text-muted-foreground ms-1 tabular-nums">
          {inks.length}
        </span>
      </h3>
      {edits.size > 0 && (
        <Button variant="ghost" size="field" onClick={() => paint(new Map())}>
          <ResetIcon />
          Reset inks
        </Button>
      )}
    </div>
    <div className="flex flex-wrap gap-1.5">
      {inks.map((ink, index) => {
        const color = edits.get(ink) ?? ink;
        return (
          <Popover key={ink}>
            <PopoverTrigger
              aria-label={`Edit ink ${index + 1}`}
              className="export-checkerboard ring-ring ring-offset-popover size-(--field-height) cursor-pointer rounded-(--field-radius) ring-offset-1 outline-none hover:ring-1 focus-visible:ring-2 data-popup-open:ring-2"
              style={{ backgroundSize: "8px 8px" }}
              title={color.toUpperCase()}
            >
              <span
                className="block size-full rounded-[inherit] border border-black/10"
                style={{ backgroundColor: color }}
              />
            </PopoverTrigger>
            <PopoverContent
              side="left"
              align="center"
              sideOffset={8}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  event.target instanceof HTMLInputElement
                ) {
                  event.currentTarget.focus();
                }
              }}
            >
              <ColorPicker
                value={color}
                onValueChange={(_, { hex }) =>
                  paint(new Map(edits).set(ink, hex))
                }
              />
            </PopoverContent>
          </Popover>
        );
      })}
    </div>
  </section>
);
