import {
  LinkIcon,
  UnlinkIcon,
  DistortIcon,
  PerspectiveIcon,
  ScaleIcon,
} from "@/components/icons/editing";
import { ActionHint } from "@/components/pixel-selection/action-hint";
import { Button } from "@/components/ui/button";
import {
  IconSegmentedControl,
  IconSegmentedControlItem,
} from "@/components/ui/icon-segmented-control";
import { ScrubSlider } from "@/components/ui/scrub-slider";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { feedback } from "@/sound/interface-audio";
import { FieldLabelsProvider } from "./field-layout";
import { FieldPair, FieldRow } from "./field-primitives";

export const TransformFields = () => {
  const { edit } = useEditor().pixelSelection;
  const v = useEditorSurfaceValue((e) => e.pixelSelection.edit.values);
  const mode = useEditorSurfaceValue(
    (e) => e.pixelSelection.edit.session?.cornerMode
  );
  if (!v) return null;
  const field = (
    key: keyof typeof v,
    label: string,
    min = -100000,
    max = 100000
  ) => (
    <FieldRow label={label}>
      <ScrubSlider
        ariaLabel={"Transform " + label}
        size="field"
        min={min}
        max={max}
        step={0.1}
        keyboardStep={1}
        scrubMin={v[key] - 45}
        scrubMax={v[key] + 45}
        className="[--scrub-fill:transparent]"
        value={Number(v[key].toFixed(1))}
        formatValue={key === "angle" ? (n) => n + "°" : undefined}
        onValueChange={(n) => edit.setValue(key, n)}
      />
    </FieldRow>
  );

  const mac = navigator.platform.includes("Mac");
  const modes = [
    [
      "Scale",
      ScaleIcon,
      edit.linked ? "Shift to stretch" : "Shift to constrain",
    ],
    ["Distort", DistortIcon, mac ? "⌘" : "Ctrl"],
    ["Perspective", PerspectiveIcon, mac ? "⌥ ⇧ ⌘" : "Ctrl Alt Shift"],
  ] as const;
  return (
    <>
      <IconSegmentedControl
        aria-label="Corner behavior"
        className="mb-1 grid-cols-3"
        variant="unframed"
        value={mode ? [mode] : []}
        onValueChange={([next]) => {
          if (
            next === "Scale" ||
            next === "Distort" ||
            next === "Perspective"
          ) {
            edit.setCornerMode(next);
            feedback("click");
          }
        }}
      >
        {modes.map(([label, Icon, shortcut]) => (
          <ActionHint key={label} label={label + " corner"} shortcut={shortcut}>
            <IconSegmentedControlItem
              aria-label={label}
              value={label}
              className="data-pressed:bg-info/10 data-pressed:text-info-foreground h-auto flex-col gap-1 py-1.5 text-(length:--field-text)"
            >
              <Icon strokeWidth={1.7} />
              {label}
            </IconSegmentedControlItem>
          </ActionHint>
        ))}
      </IconSegmentedControl>
      <FieldPair label="Center">
        {field("x", "X")}
        {field("y", "Y")}
      </FieldPair>
      <FieldPair
        label="Size"
        action={
          <ActionHint
            label={edit.linked ? "Unlink dimensions" : "Link dimensions"}
            shortcut="Shift"
          >
            <Button
              size="icon-field"
              variant="outline"
              aria-label="Link dimensions"
              aria-pressed={edit.linked}
              onClick={() => edit.toggleLink()}
            >
              {edit.linked ? <LinkIcon /> : <UnlinkIcon />}
            </Button>
          </ActionHint>
        }
      >
        {field("width", "W", 1)}
        {field("height", "H", 1)}
      </FieldPair>
      <FieldLabelsProvider labels="inline">
        {field("angle", "Rotation", -360, 360)}
      </FieldLabelsProvider>
    </>
  );
};
