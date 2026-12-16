import type { Editor } from "@punchpress/engine";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { Slider } from "@/components/ui/slider";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { LevelFields } from "./level-fields";
type Setting = keyof NonNullable<
  Editor["pixelSelection"]["edit"]["session"]
>["settings"];

export const AdjustmentFields = () => {
  const { edit } = useEditor().pixelSelection;
  const session = useEditorSurfaceValue((e) => e.pixelSelection.edit.session);
  if (!session) return null;
  const { mode, settings: s } = session;
  const row = (
    key: Setting,
    label: string,
    gradient: string,
    min = -100,
    max = 100
  ) => {
    const change = (n: number) => edit.setAdjustment({ [key]: n });
    return (
      <div className="grid gap-1 py-1">
        <div className="grid grid-cols-[1fr_60px] items-center text-(length:--field-text)">
          <span>{label}</span>
          <ScrubSlider
            ariaLabel={label + " value"}
            min={min}
            max={max}
            step={1}
            size="field"
            value={s[key]}
            onValueChange={change}
          />
        </div>
        <Slider
          aria-label={label}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              if (event.key === "Escape") edit.cancel();
              else void edit.commit();
            }
          }}
          trackClassName="h-2.5 rounded-sm border-foreground/10"
          trackStyle={{ background: "linear-gradient(90deg," + gradient + ")" }}
          hideFill
          min={min}
          max={max}
          step={1}
          showValue={false}
          value={s[key]}
          onChange={(v) => change(Number(v))}
        />
      </div>
    );
  };
  const gray = "#111,#fff";
  if (mode === "Hue / Saturation")
    return (
      <>
        {row("hue", "Hue", "#4dd,#58f,#e6e,#f54,#fe4,#5d5,#4dd", -180, 180)}
        {row("saturation", "Saturation", `#888,hsl(${s.hue} 100% 55%)`)}
        {row("lightness", "Lightness", gray)}
      </>
    );
  if (mode === "Brightness / Contrast")
    return (
      <>
        {row("brightness", "Brightness", gray)}
        {row("contrast", "Contrast", "#888,#aaa 35%,#ddd 49%,#222 51%,#111")}
      </>
    );
  return <LevelFields />;
};
